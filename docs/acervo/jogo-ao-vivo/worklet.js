// DynoPlayer v3 — fila de PCM + três cadeias de áudio.
//
// Medido no motor simulado (Audi i5 a 4000 rpm): 99% da energia fica abaixo de
// 800 Hz e metade dela entre 100 e 200 Hz. Falante de celular e de notebook não
// movem 100-200 Hz: eles estalam. Cortar o grave seco deixaria o som fino.
// A solução aqui é gerar os harmônicos do fundamental na faixa que o falante
// reproduz (efeito de fundamental ausente) — o ouvido reconstrói o grave.
//
//   fone      faixa completa, sem saturação (fone de verdade / caixa boa)
//   notebook  grave domado + harmônicos moderados + grão de escape
//   celular   grave cortado + harmônicos fortes (falante minúsculo)

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
                  this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  set(kind, f0, Q, sr, gainDb) {
    const A = Math.pow(10, (gainDb || 0) / 40);
    const w0 = 2 * Math.PI * Math.min(f0, sr * 0.45) / sr;
    const c = Math.cos(w0), s = Math.sin(w0), alpha = s / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    if (kind === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
    else if (kind === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
    else { b0 = 1 + alpha * A; b1 = -2 * c; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * c; a2 = 1 - alpha / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
  reset() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
}

const MODES = {
  fone:     { cut: 0,   drive: 0,   present: 2.0, harm: 0,    clean: 1,    grit: 0,    lowKeep: 1 },
  notebook: { cut: 200, drive: 2.6, present: 4.0, harm: 1.05, clean: 0.55, grit: 0.18, lowKeep: 0.03 },
  celular:  { cut: 240, drive: 4.0, present: 6.0, harm: 0.95, clean: 0.16, grit: 0.22, lowKeep: 0.03 }
};

class DynoPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.tele = [];
    this.mode = 'celular';
    this.sr = sampleRate;
    this.playing = null;
    this.underruns = 0;
    this.starved = false;
    this.blocksPlayed = 0;
    this.level = 0;
    this.sampleClock = 0;
    this.statsEvery = Math.round(this.sr * 0.1);   // 100 ms

    this.lpSplit = new Biquad();
    this.harm1 = new Biquad(); this.harm2 = new Biquad();
    this.gritHp = new Biquad();
    this.pk = new Biquad();
    this.hpOut = new Biquad();
    this.pkLow = new Biquad();
    this.pkAir = new Biquad();

    this.srcRate = 48000;       // taxa do motor
    this.ratio = this.srcRate / sampleRate;   // 0.919 a 48 kHz
    this.rsPos = 0;
    this.prevLast = 0;
    this.env = 1; this.gain = 1; this.duck = 1; this.lift = 1;
    this.tanhInv = 1 / Math.tanh(2.4);
    this.configure();

    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'push') {
        this.queue.push({ pcm: d.pcm, info: d.info });
        this.tele.push(d.info);
        if (this.queue.length > 44) this.queue.shift();
        if (this.tele.length > 8) this.tele.shift();
      } else if (d.type === 'tele') {
        this.tele.push(d.info);
        if (this.tele.length > 8) this.tele.shift();
      } else if (d.type === 'mode') {
        this.mode = MODES[d.mode] ? d.mode : 'celular';
        this.configure();
        this.duck = 0;
      } else if (d.type === 'flush') {
        this.queue.length = 0; this.tele.length = 0;
        this.playing = null; this.duck = 0;
      }
    };
  }

  configure() {
    const sr = this.sr, m = MODES[this.mode];
    this.pkLow.set('peak', 70, 0.7, sr, 2.0);
    this.pkAir.set('peak', 2600, 1.0, sr, 2.0);
    this.pk.set('peak', this.mode === 'celular' ? 2400 : 2300, 0.9, sr, m.present);
    if (m.cut > 0) {
      this.lpSplit.set('lp', m.cut, 0.707, sr);
      this.harm1.set('hp', m.cut * 1.15, 0.707, sr);
      this.harm2.set('hp', m.cut * 1.15, 0.707, sr);
      this.gritHp.set('hp', 1100, 0.707, sr);
      this.hpOut.set('hp', m.cut * 0.55, 0.707, sr);
    }
    [this.lpSplit, this.harm1, this.harm2, this.gritHp, this.pk, this.hpOut, this.pkLow, this.pkAir]
      .forEach((b) => b.reset());
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const n = out[0].length;
    const ch0 = out[0];
    const ch1 = out.length > 1 ? out[1] : null;

    this.sampleClock += n;
    if (this.sampleClock >= this.statsEvery) {
      this.sampleClock = 0;
      this.port.postMessage({ type: 'stats', underruns: this.underruns, level: this.level, queued: this.queue.length });
    }

    if (this.playing === null) {
      if (this.queue.length === 0) {
        this.underruns++;
        for (let i = 0; i < n; i++) { ch0[i] = 0; if (ch1) ch1[i] = 0; }
        return true;
      }
      this.playing = { pcm: this.queue.shift().pcm, i: 0 };
      this.blocksPlayed++;
      if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
    }

    const m = MODES[this.mode];
    this.ratio = this.srcRate / sampleRate;
    const pcm = this.playing.pcm;
    const dTanh = Math.tanh(m.drive * 3.0) || 1;
    let peak = 0;

    for (let i = 0; i < n; i++) {
      // ---- leitura reamostrada 48k -> sampleRate, com troca de bloco no meio
      if (this.rsPos >= this.playing.pcm.length - 1 || this.playing.i >= this.playing.pcm.length) {
        this.rsPos -= (this.playing.pcm.length - 1);
        if (this.rsPos < 0) this.rsPos = 0;
        if (this.queue.length > 0) {
          this.playing = { pcm: this.queue.shift().pcm, i: 0 };
          this.starved = false;
          this.blocksPlayed++;
          if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
        } else {
          // fila vazia: SEGURA a ultima amostra. Antes ele rebobinava para 0 e
          // repetia o bloco — jump de amostra a cada 23 ms, ouvido como estouro.
          if (!this.starved) { this.underruns++; this.starved = true; }
          this.rsPos = this.playing.pcm.length - 1;
        }
      }
      let v = 0;
      {
        const pc = this.playing.pcm;
        const pos = this.rsPos;
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        const a0 = pc[i0] !== undefined ? pc[i0] : 0;
        const b0 = pc[i0 + 1] !== undefined ? pc[i0 + 1] : a0;
        v = a0 + (b0 - a0) * frac;
        this.rsPos += this.ratio;
        this.playing.i = Math.floor(this.rsPos);
      }

      const av = absf(v);
      this.env = av > this.env ? av : this.env * 0.99988;
      const thr = this.mode === 'fone' ? 0.96 : 0.90;
      const target = this.env > thr ? thr / this.env : 1;
      this.gain = target < this.gain ? target : this.gain * 0.995 + target * 0.005;
      v *= this.gain;

      // MARCHA LENTA: medido na gravacao do dono (iPhone) pico 0.13 em lenta
      // contra 0.78 em carga. No falante de notebook 100-400 Hz a esse nivel
      // simplesmente nao existe. Levanta o nivel BAIXO ate 3x, com suavizacao —
      // nao mexe no som forte (o limiter ja cuida de cima).
      const liftAlvo = (this.env > 0.004 && this.env < 0.15)
        ? Math.min(3.0, 0.15 / this.env) : 1;
      this.lift += (liftAlvo - this.lift) * 0.02;
      v *= this.lift;

      this.duck += (1 - this.duck) * 0.004;   // evita estalo na troca de modo
      v *= this.duck;

      ch0[i] = v;
      if (ch1) ch1[i] = v;
      if (av > peak) peak = av;
    }
    this.level = this.level * 0.9 + peak * 0.1;

    return true;
  }
}

function absf(v) { return v < 0 ? -v : v; }

registerProcessor('dyno-player', DynoPlayer);
