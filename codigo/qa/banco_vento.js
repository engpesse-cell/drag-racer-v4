// banco_vento.js — prova a camada de VENTO do som-worklet.js SEM placa de som.
// Mesma receita do banco_turbo.js (stub de AudioWorkletProcessor + vm).
//
// Mede, com o motor MUDO (sem PCM na fila) e torcida/pneu/rolagem zerados:
//   1) nível do vento em 0 / 60 / 120 / 200 / 260 km/h — crescimento monotônico e teto
//   2) onde a energia está: banda de ar (420-6500 Hz) contra grave (<200 Hz) — vento é ar, não rumble
//   3) pico do mix com motor a plena carga em 200 km/h (não pode clipar)
//   4) custo por bloco
//
// uso: node qa/banco_vento.js [arquivo-worklet]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ARQ = process.argv[2] || path.join(__dirname, '..', 'som-worklet.js');
const SR = 48000, BLOCO = 128;

function carrega() {
  let Proc = null;
  const shim = {
    sampleRate: SR,
    AudioWorkletProcessor: class { constructor() { this.port = { postMessage() {}, onmessage: null }; } },
    registerProcessor: (n, c) => { Proc = c; },
    console, Math, Float32Array, Array, Object, Number, isFinite, performance,
  };
  vm.createContext(shim);
  vm.runInContext(fs.readFileSync(ARQ, 'utf8'), shim, { filename: ARQ });
  if (!Proc) { console.error('worklet nao registrou processador'); process.exit(1); }
  return Proc;
}

// roda N segundos com v (m/s) e rpm/pedal fixos; pcmMotor=false deixa o motor mudo
function roda(vMs, dur, opts) {
  opts = opts || {};
  const Proc = carrega();
  const p = new Proc();
  p.vol.torcida = 0; p.vol.pneu = 0; p.vol.ambiente = opts.ambiente === undefined ? 1 : opts.ambiente;
  p.tur.ligado = 0;
  const total = Math.round(dur * SR);
  const saida = new Float32Array(total);
  const custos = [];
  let i = 0, t = 0, pico = 0;
  while (i < total) {
    const n = Math.min(BLOCO, total - i);
    const out = [new Float32Array(n), new Float32Array(n)];
    p.est.v = vMs;
    p.est.rpm = opts.rpm || 0;
    // o worklet cala quando não há PCM na fila (o motor é o único relógio): para medir o vento
    // sozinho, empurro PCM de ZEROS — motor mudo de verdade, não "fila vazia".
    if (opts.pcm) p.fila.push(pcm(t, 512, opts));
    else if (opts.silencio !== false) p.fila.push(new Float32Array(512));
    const a0 = process.hrtime.bigint();
    p.process([], [out]);
    custos.push(Number(process.hrtime.bigint() - a0) / 1e6);
    saida.set(out[0], i);
    for (let k = 0; k < n; k++) { const a = Math.abs(out[0][k]); if (a > pico) pico = a; }
    t += n / SR; i += n;
  }
  return { saida, custos, pico };
}

// motor de mentira: trem de pulsos a rpm/15 Hz (4 tempos), pico 0.30
function pcm(t0, n, o) {
  const a = new Float32Array(n), rpm = o.rpm || 6000;
  for (let k = 0; k < n; k++) {
    const t = t0 + k / SR, f = rpm / 15, fase = (t * f) % 1;
    a[k] = Math.exp(-fase * 22) * 0.30 * Math.sin(2 * Math.PI * 3 * fase) + 0.006 * Math.sin(2 * Math.PI * 90 * t);
  }
  return a;
}

const rms = (a) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * a[k]; return Math.sqrt(s / a.length); };
const dB = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

// energia (soma de potência) numa faixa, por DFT janelada em poucos bins
function banda(x, fmin, fmax) {
  const N = 4096, passo = Math.max(1, Math.floor((x.length - N) / 8));
  let pot = 0, cont = 0;
  for (let ini = 0; ini + N <= x.length; ini += passo) {
    for (let k = Math.max(1, Math.round(fmin * N / SR)); k <= Math.round(fmax * N / SR); k++) {
      const w = 2 * Math.PI * k / N;
      let re = 0, im = 0;
      for (let j = 0; j < N; j++) {
        const v = x[ini + j] * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / N));
        re += v * Math.cos(w * j); im -= v * Math.sin(w * j);
      }
      pot += (re * re + im * im) / (N * N); cont++;
    }
  }
  return pot / Math.max(1, cont);
}

console.log('arquivo:', ARQ, '\n');
console.log('-- 1) nível do vento por velocidade (motor mudo, 2 s por ponto) --');
const pontos = [0, 60, 120, 200, 260];
let anterior = -Infinity, monotonico = true;
for (const kmh of pontos) {
  const r = roda(kmh / 3.6, 2.0);
  const ultimoSegundo = r.saida.subarray(Math.round(1.0 * SR));
  const nivel = rms(ultimoSegundo);
  if (nivel + 0.05 < anterior) monotonico = false;
  anterior = Math.max(anterior, nivel);
  console.log(`  ${String(kmh).padStart(3)} km/h  rms ${nivel.toFixed(5)}  ${dB(nivel).toFixed(1)} dBFS  pico ${r.pico.toFixed(3)}`);
}
console.log('  monotônico (não cai ao subir a velocidade):', monotonico);

console.log('\n-- 2) onde está a energia a 200 km/h --');
const r200 = roda(200 / 3.6, 2.0);
const seg = r200.saida.subarray(SR);
const ar = banda(seg, 420, 6500), grave = banda(seg, 30, 200);
console.log(`  ar 420-6500 Hz ${(10 * Math.log10(ar)).toFixed(1)} dB · grave 30-200 Hz ${(10 * Math.log10(grave)).toFixed(1)} dB ·` +
            ` diferença ${(10 * Math.log10(ar) - 10 * Math.log10(grave)).toFixed(1)} dB a favor do ar`);

console.log('\n-- 3) mix completo a 200 km/h com motor a plena carga (clipa?) --');
const mix = roda(200 / 3.6, 2.0, { pcm: true, rpm: 6500 });
const mixComVento = mix.pico;
const pMudo = new (carrega())();   // mesmo worklet, vento desligado pelo volume de ambiente do vento
pMudo.vol.torcida = 0; pMudo.vol.pneu = 0;
// vento = 0 quando ambiente = 0; som puro do motor
const mixSem = roda(200 / 3.6, 2.0, { pcm: true, rpm: 6500, ambiente: 0 });
console.log(`  pico com vento ${mixComVento.toFixed(3)} · sem vento ${mixSem.pico.toFixed(3)} · soma do vento ${dB(rms(mix.saida)) - dB(rms(mixSem.saida))} dB no total`);

console.log('\n-- 4) custo por bloco --');
const c = r200.custos.slice(20).sort((a, b) => a - b);
console.log(`  mediana ${c[Math.floor(c.length / 2)].toFixed(4)} ms · p95 ${c[Math.floor(c.length * 0.95)].toFixed(4)} ms (orçamento do bloco: 2,67 ms)`);
