// worklet-lab.js — processador de áudio do motor para o LABORATÓRIO (v3, 17/11/2026).
//
// POR QUE EXISTE: o /worklet.js original declara uma tabela de modos (fone/notebook/celular)
// com drive, present, harm e grit — e NUNCA usa no laço de process(): o process() só reamostra
// e limita. Medido na saída do próprio lab (FFT): 3k-8k = 0,0% e 1k-3k = 0,1% em QUALQUER
// modo — o som que sai é o PCM cru do engine_sim.
//
// v3 (defeito medido na gravação do dono, 17/11 22:29): "picotado, cheio de ruído" + delay.
// Causas medidas:
//   1) EMENDA DE BLOCO COM ERRO DE 1 AMOSTRA: quando a leitura cruzava o fim do bloco de 1024
//      amostras, o código fazia rsPos -= (L-1) e descartava 1 amostra da fonte a cada emenda.
//      A 44100 Hz, bloco de 1024 = 23,2 ms => uma descontinuidade a 43 Hz. A gravação do dono
//      mostrou cliques a 46,9 Hz (espalhamento mediano 21 ms): era isto.
//   2) FOME DE BUFFER: com fila em 0 o código segurava a ÚLTIMA amostra (DC hold) e voltava
//      a tocar depois — degrau audível a cada ocorrência.
//   3) FILA DE 40 BLOCOS: 40 x 23,2 ms = 929 ms de atraso entre o pedal e o som.
//   4) taxa da fonte cravada em 44100 em vez de vir do motor (es_get_sim_freq).
//
// Nada de sample gravado, nada de som sintético: é o PCM do engine_sim, tratado.

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
                  this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }
  setLowShelf(f0, Q, sr, gainDb) {
    const A = Math.pow(10, gainDb / 40), w0 = 2 * Math.PI * Math.min(f0, sr * 0.45) / sr;
    const c = Math.cos(w0), s = Math.sin(w0), alpha = s / (2 * Q), sq = 2 * Math.sqrt(A) * alpha;
    const a0 = (A + 1) + (A - 1) * c + sq;
    this.b0 = (A * ((A + 1) - (A - 1) * c + sq)) / a0;
    this.b1 = (2 * A * ((A - 1) - (A + 1) * c)) / a0;
    this.b2 = (A * ((A + 1) - (A - 1) * c - sq)) / a0;
    this.a1 = (-2 * ((A - 1) + (A + 1) * c)) / a0;
    this.a2 = ((A + 1) + (A - 1) * c - sq) / a0;
    return this;
  }
  set(kind, f0, Q, sr, gainDb) {
    const A = Math.pow(10, (gainDb || 0) / 40);
    const w0 = 2 * Math.PI * Math.min(f0, sr * 0.45) / sr;
    const c = Math.cos(w0), s = Math.sin(w0), alpha = s / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    if (kind === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
    else if (kind === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
    else { b0 = 1 + alpha * A; b1 = -2 * c; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * c; a2 = 1 - alpha / A; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
  reset() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  bypass() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.reset(); return this; }
}

// drive  = quanto de saturação (gera harmônicos)
// harm   = quanto de oitava retificada (engrossa o timbre)
// grit   = ruído alto (o "rasgado" de escape)
// present= ressonância em ~2,3 kHz (presença)
// cut    = corte de grave que o falante do aparelho não reproduz
// lowKeep= quanto do grave original fica (o resto vira harmônico)
const MODES = {
  // 'cru' = REFERÊNCIA: bypass total. Serve para medir o que o engine_sim entrega de fato,
  // sem eu atribuir ao motor um timbre que veio do DSP (regra dura do dono).
  cru:      { drive: 0.0, harm: 0.00, grit: 0.00, present: 0.0, cut: 0,   lowKeep: 1.00, clean: 1.00, bypass: true },
  fone:     { drive: 0.6, harm: 0.00, grit: 0.00, present: 0.0, cut: 0,   lowKeep: 1.00, clean: 1.00 },
  // notebook: SÓ reprodução (o que o falante pequeno não faz). Low shelf em vez de corte seco,
  // como o GPT recomendou. Sem saturação, sem oitava retificada, sem ruído inventado.
  notebook: { drive: 0.0, harm: 0.00, grit: 0.00, present: 0.0, cut: 190, lowKeep: 0.50, clean: 1.00, shelf: -6 },
  celular:  { drive: 0.0, harm: 0.00, grit: 0.00, present: 0.0, cut: 240, lowKeep: 0.25, clean: 1.00, shelf: -9 }
};

const MAX_FILA = 16;         // teto de SEGURANÇA (patológico). O controle normal é o alvo de 5.
const ESTATISTICA_MS = 25;   // relatório de fila a cada 25 ms (controle fino)

// ------------------------------------------------------------------ ESPACIAL (binaural)
// O áudio espacial do iPhone (AirPods, head tracking) NÃO é exposto ao navegador. Para o jogador
// ouvir o motor posicionado no espaço, quem renderiza somos nós — com modelo físico, não com
// sample de terceiro:
//   ITD  = atraso entre orelhas pela fórmula de Woodworth: (a/c)(θ + sen θ), a = 8,75 cm, c = 343 m/s
//   ILD  = sombra de cabeça: pólo simples (lowpass) na orelha oposta, corte cai com o ângulo
// É um modelo simplificado (não é HRTF medida) — e é medido no banco: ITD em amostras e ILD em dB.
class Atraso {
  constructor(n) { this.n = n | 0; this.b = new Float32Array(this.n); this.i = 0; }
  escreve(x) { this.b[this.i] = x; this.i = (this.i + 1) % this.n; }
  le(d) {                              // d em amostras, fracionário, >= 1
    let r = this.i - d; while (r < 0) r += this.n;
    const i0 = Math.floor(r) % this.n, fr = r - Math.floor(r);
    const a = this.b[i0], b = this.b[(i0 + 1) % this.n];
    return a + (b - a) * fr;
  }
}
class PoloSombra {                     // lowpass de polo simples (sombra de cabeça)
  constructor() { this.y = 0; this.fc = 4000; this.sr = 48000; }
  set(fc, sr) { this.fc = fc; this.sr = sr; }
  run(x) {
    const a = Math.exp(-2 * Math.PI * this.fc / this.sr);
    this.y = (1 - a) * x + a * this.y;
    return this.y;
  }
}

class DynoPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = []; this.tele = [];
    this.mode = 'notebook';
    this.sr = sampleRate;
    this.playing = null;
    this.underruns = 0; this.starved = false; this.blocksPlayed = 0; this.emendas = 0;
    this.level = 0; this.sampleClock = 0; this.recebidos = 0; this.lenUltimo = 0;
    this.statsEvery = Math.round(this.sr * ESTATISTICA_MS / 1000);
    this.lpSplit = new Biquad(); this.hpGrit = new Biquad();
    this.pk = new Biquad(); this.hpOut = new Biquad();
    this.srcRate = 44100;
    this.pcmLen = 1024;
    this.ratio = this.srcRate / sampleRate;
    this.rsPos = 0;
    this.env = 0; this.gain = 1; this.duck = 0; this.lift = 1;
    this.meanAbs = 0; this.gritState = 0;
    this.fade = 1;
    // ---- PARÂMETROS EDITÁVEIS (o dono pediu: som 1000% configurável). Nada aqui inventa som:
    // é ganho, filtro de reprodução, limiter e buffer — a fonte continua sendo o engine_sim.
    this.tune = { ganhoDb: 0, limite: true, thr: 0.90, cut: 0, shelf: 0, drive: 0, present: 0, lift: true };
    this.ganhoLin = 1;
    // espacial: azimute em graus (0 = fonte na frente, +90 = direita), distância em metros
    this.esp = { on: false, azimute: 0, distancia: 1.0 };
    this.atL = new Atraso(64); this.atR = new Atraso(64);
    this.sombraL = new PoloSombra(); this.sombraR = new PoloSombra();
    this.configure();
    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'push') {
        this.queue.push({ pcm: d.pcm, info: d.info });
        this.recebidos++; this.lenUltimo = d.pcm ? d.pcm.length : -1;
        while (this.queue.length > MAX_FILA) { this.queue.shift(); this.descartados = (this.descartados || 0) + 1; }   // teto duro
        if (d.info) this.tele.push(d.info);
        if (this.tele.length > 8) this.tele.shift();
      } else if (d.type === 'mode') {
        this.mode = MODES[d.mode] ? d.mode : 'notebook';
        this.configure();
      } else if (d.type === 'src') {
        if (d.rate > 1000) this.srcRate = d.rate;                 // taxa real do motor
        if (d.bloco > 0) this.pcmLen = d.bloco;
      } else if (d.type === 'espacial') {
        const e = d.params || {};
        if (typeof e.on === 'boolean') this.esp.on = e.on;
        if (isFinite(e.azimute)) this.esp.azimute = e.azimute;
        if (isFinite(e.distancia)) this.esp.distancia = e.distancia;
      } else if (d.type === 'tune') {
        var t = d.params || {};
        for (var k in t) if (Object.prototype.hasOwnProperty.call(t, k)) this.tune[k] = t[k];
        this.configure();
      } else if (d.type === 'flush') {
        this.queue.length = 0; this.playing = null; this.rsPos = 0; this.fade = 1;
      }
    };
  }

  configure() {
    this.ganhoLin = Math.pow(10, (this.tune.ganhoDb || 0) / 20);
    const sr = this.sr, m = MODES[this.mode], t = this.tune;
    // o que o painel manda vence o preset; preset só preenche o que não foi tocado
    const cut = t.cut || m.cut, shelf = (t.shelf || m.shelf || 0);
    if (cut > 0 && shelf) this.lpSplit.setLowShelf(cut, 0.707, sr, shelf);
    else this.lpSplit.bypass();
    this.hpOut.bypass();
    this.hpGrit.bypass();
    const pres = t.present || m.present;
    if (pres > 0) this.pk.set('peak', 2300, 0.9, sr, pres); else this.pk.bypass();
    [this.lpSplit, this.hpGrit, this.pk, this.hpOut].forEach((b) => b.reset());
  }

  // próximo bloco sem tirar da fila: serve só para a interpolação da emenda
  _proxPrimeira() {
    return this.queue.length ? this.queue[0].pcm[0] : null;
  }

  process(inputs, outputs) {
    const out = outputs[0];
    const n = out[0].length;
    const ch0 = out[0], ch1 = out.length > 1 ? out[1] : null;

    this.sampleClock += n;
    if (this.sampleClock >= this.statsEvery) {
      this.sampleClock = 0;
      this.port.postMessage({ type: 'stats', underruns: this.underruns, level: this.level,
        queued: this.queue.length, emendas: this.emendas, recebidos: this.recebidos, descartados: this.descartados || 0,
        played: this.blocksPlayed, ratio: +this.ratio.toFixed(4), srcRate: this.srcRate,
        lenUltimo: this.lenUltimo, sr: this.sr,
        durBlocoMs: +(this.pcmLen / this.srcRate * 1000).toFixed(2) });
    }

    if (this.playing === null) {
      if (this.queue.length === 0) {
        // FOME: silêncio e fade ZERADO. Antes voltava com fade=1 e o bloco novo entrava no talo
        // (estalo seco a cada fome).
        if (!this.starved) { this.underruns++; this.starved = true; }
        this.fade = 0;
        for (let i = 0; i < n; i++) { ch0[i] = 0; if (ch1) ch1[i] = 0; }
        return true;
      }
      this.playing = { pcm: this.queue.shift().pcm };
      this.blocksPlayed++;
      this.starved = false;
      if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
    }

    const m = MODES[this.mode];
    this.ratio = this.srcRate / sampleRate;
    const tanhNorm = Math.tanh(m.drive * 2.6) || 1;
    let peak = 0;

    for (let i = 0; i < n; i++) {
      // ---- EMENDA CORRETA: a leitura é contínua entre blocos. Nada de perder amostra.
      // Bloco tem L amostras (índices 0..L-1). Só trocamos quando a posição PASSA do fim (>= L),
      // e aí subtraímos L — a posição fracionária continua exatamente onde estava.
      let pc = this.playing.pcm, L = pc.length;
      if (this.rsPos >= L) {
        this.rsPos -= L;
        if (this.queue.length > 0) {
          this.playing = { pcm: this.queue.shift().pcm };
          this.emendas++; this.blocksPlayed++; this.starved = false;
          if (this.tele.length) this.port.postMessage({ type: 'telemetry', info: this.tele.shift() });
          pc = this.playing.pcm; L = pc.length;
        } else {
          // FOME: NÃO REPETIR o bloco. Era isto o "lento e pesado": com a fila vazia o código
          // voltava this.rsPos para 0 e tocava o MESMO bloco de novo (repetição audível e
          // emendas contadas em dobro: 14.390 emendas para 7.781 blocos no relatório do dono).
          if (!this.starved) { this.underruns++; this.starved = true; }
          this.playing = null; this.rsPos = 0; this.fade = 0;
          for (let j = i; j < n; j++) { ch0[j] = 0; if (ch1) ch1[j] = 0; }
          break;
        }
      }
      const pos = this.rsPos < 0 ? 0 : this.rsPos;
      const i0 = pos | 0, frac = pos - i0;
      const a0 = pc[i0] !== undefined ? pc[i0] : 0;
      let b0;
      if (i0 + 1 < L) b0 = pc[i0 + 1];
      else { const p1 = this._proxPrimeira(); b0 = (p1 === null ? a0 : p1); }  // emenda interpolada
      // FADE-IN por amostra (4 ms) na volta de uma fome: sem isto o bloco novo entrava no talo.
      if (this.fade < 1) this.fade = Math.min(1, this.fade + 1 / (this.sr * 0.004));
      let v = (a0 + (b0 - a0) * frac) * this.fade;
      this.rsPos += this.ratio;

      // ---- controle de nível (sem estourar)
      const av = v < 0 ? -v : v;
      this.env = av > this.env ? av : this.env * 0.99988;

      // ---- REPRODUÇÃO (nada de timbre inventado): shelf do aparelho + presença opcional
      let y = v;
      const drv = this.tune.drive || m.drive;
      if (drv > 0) { const sat = Math.tanh(v * drv * 2.6) / tanhNorm; y = m.clean * v + (1 - m.clean) * sat; }
      if ((this.tune.cut || m.cut) > 0 && (this.tune.shelf || m.shelf)) y = this.lpSplit.run(y);
      if ((this.tune.present || m.present) > 0) y = this.pk.run(y);

      // ---- ganho mestre (o dono escolhe; estúdio usa 0 dB e limiter OFF)
      y *= this.ganhoLin;

      // ---- limite de pico (desligável: em estúdio não se comprime a referência)
      if (this.tune.limite) {
        const thr = this.tune.thr || (this.mode === 'fone' ? 0.96 : 0.90);
        const target = this.env > thr ? thr / this.env : 1;
        this.gain = target < this.gain ? target : this.gain * 0.995 + target * 0.005;
      } else { this.gain += (1 - this.gain) * 0.01; }
      y *= this.gain;

      // ---- marcha lenta: sobe o nível baixo sem mexer no forte (desligável)
      if (this.tune.lift) {
        const liftAlvo = (this.env > 0.004 && this.env < 0.15) ? Math.min(2.2, 0.15 / this.env) : 1;
        this.lift += (liftAlvo - this.lift) * 0.02;
        y *= this.lift;
      }

      this.duck += (1 - this.duck) * 0.004;
      y *= this.duck;
      if (y > 0.98) y = 0.98; else if (y < -0.98) y = -0.98;

      // ---- ESPACIAL: vira L/R a partir do mono (fonte pontual em torno do ouvinte)
      let yL = y, yR = y;
      if (this.esp.on) {
        const az = this.esp.azimute * Math.PI / 180;
        const aCab = 0.0875, cSOM = 343, sr = this.sr;
        const itd = (aCab / cSOM) * (az + Math.sin(az));         // segundos (sinal: + = direita)
        const itdAmostras = Math.abs(itd) * sr;
        const dL = 1 + (itd > 0 ? itdAmostras : 0);              // fonte à direita: esquerda atrasa
        const dR = 1 + (itd < 0 ? itdAmostras : 0);
        const ang = Math.abs(Math.sin(az));                     // 0 = frente, 1 = lado
        const fcPerto = 20000, fcLonge = 4000 - 3300 * ang;     // 4 kHz -> 700 Hz no lado oposto
        this.sombraL.set(az > 0 ? fcLonge : fcPerto, sr);
        this.sombraR.set(az < 0 ? fcLonge : fcPerto, sr);
        this.atL.escreve(y); this.atR.escreve(y);
        yL = this.sombraL.run(this.atL.le(dL)) * (az > 0 ? 0.78 : 1.0);
        yR = this.sombraR.run(this.atR.le(dR)) * (az < 0 ? 0.78 : 1.0);
        const aten = 1 / (1 + Math.max(0, this.esp.distancia - 1) * 0.25);   // distância
        yL *= aten; yR *= aten;
      }
      ch0[i] = yL;
      if (ch1) ch1[i] = yR;
      if (av > peak) peak = av;
    }
    this.level = this.level * 0.9 + peak * 0.1;
    return true;
  }
}

registerProcessor('dyno-player', DynoPlayer);
