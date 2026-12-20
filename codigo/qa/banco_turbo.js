// banco_turbo.js — prova o DSP das camadas de turbina do som-worklet.js SEM placa de som.
// Stub de AudioWorkletProcessor + vm (receita da skill verificacao-deterministica-de-audioworklet).
//
// Mede DUAS passagens da mesma cena (mesmo PCM de motor sintético):
//   A) turbo desligado  -> é o piso do motor
//   B) turbo ligado     -> quanto o turbo soma (dB) e se o assobio VARRE com o eixo
// Além disso: tempo até 90% do boost, nº de descargas por soltada e custo por bloco.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ARQ = process.argv[2] || path.join(__dirname, '..', 'som-worklet.js');
const SR = 48000, BLOCO = 128, DUR = 4.0;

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

// cena: 0,5 s em lenta -> pé no fundo até 3,2 s (giro subindo) -> pé fora até 4,0 s
function cena(t) {
  if (t < 0.5) return { rpm: 900, ped: 0.05 };
  if (t < 3.2) return { rpm: 2500 + 2600 * Math.min(1, (t - 0.5) / 2.4), ped: 1.0 };
  return { rpm: 4800, ped: 0.0 };
}

// PCM de motor sintético: trem de pulsos a rpm/15 Hz (ordem 4 de um 4 tempos), pico 0.30
function pcmMotor(t0, n) {
  const a = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const t = t0 + k / SR;
    const s = cena(t);
    const f = s.rpm / 15;
    const fase = (t * f) % 1;
    const pulso = Math.exp(-fase * 22) * 0.30;
    a[k] = pulso * Math.sin(2 * Math.PI * 3 * fase) + 0.006 * Math.sin(2 * Math.PI * 90 * t);
  }
  return a;
}

function roda(turboLigado) {
  const Proc = carrega();
  const p = new Proc();
  const msg = [];
  p.port.postMessage = (m) => msg.push(m);
  p.tur.ligado = turboLigado ? 1 : 0;
  p.vol.torcida = 0; p.vol.pneu = 0; p.vol.ambiente = 0;   // isola: sobra motor + turbo
  const total = Math.round(DUR * SR);
  const saida = new Float32Array(total);
  const boost = [], eixo = [], custos = [];
  let i = 0, t = 0;
  while (i < total) {
    const n = Math.min(BLOCO, total - i);
    const out = [new Float32Array(n), new Float32Array(n)];
    const s = cena(t);
    p.tur.ped = s.ped; p.tur.rpm = s.rpm;
    p.fila.push(pcmMotor(t, 512));
    const a0 = process.hrtime.bigint();
    p.process([], [out]);
    custos.push(Number(process.hrtime.bigint() - a0) / 1e6);
    saida.set(out[0], i);
    t += n / SR;
    if (i % 4800 === 0) { boost.push(+p.tur.boost.toFixed(3)); eixo.push(Math.round(p.tur.eixo)); }
    i += n;
  }
  const stats = msg.filter((m) => m && m.type === 'stats');
  return { saida, boost, eixo, custos, ult: stats[stats.length - 1] || {} };
}

function rms(a) { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * a[k]; return Math.sqrt(s / a.length); }
function domFreq(x, i0, i1, fmin, fmax) {
  const seg = x.subarray(i0, i1);
  const N = 1 << Math.floor(Math.log2(seg.length));
  let maxF = 0, maxE = -1;
  for (let k = Math.round(fmin * N / SR); k < Math.round(fmax * N / SR); k++) {
    let re = 0, im = 0;
    const w = 2 * Math.PI * k / N;
    for (let j = 0; j < N; j++) {
      const v = seg[j] * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / N));
      re += v * Math.cos(w * j); im -= v * Math.sin(w * j);
    }
    const e = re * re + im * im;
    if (e > maxE) { maxE = e; maxF = k * SR / N; }
  }
  return Math.round(maxF);
}
const jan = (a, b) => [Math.round(a * SR), Math.round(b * SR)];

const A = roda(false), B = roda(true);
const dB = (x, y) => (x > 0 && y > 0 ? 20 * Math.log10(y / x) : NaN);

console.log('arquivo:', ARQ);
const cOrd = A.custos.slice(20).sort((x, y) => x - y);
console.log('custo/bloco: mediana', cOrd[Math.floor(cOrd.length / 2)].toFixed(3), 'ms | p95',
            cOrd[Math.floor(cOrd.length * 0.95)].toFixed(3), 'ms (1o bloco', A.custos[0].toFixed(1), 'ms = JIT)');

console.log('\n-- TURBO soma quanto em cima do motor? (dB, mesma cena) --');
for (const [nome, a, b] of [['lenta', 0.25, 0.45], ['spool 1,0-1,2 s', 1.0, 1.2], ['pleno 2,9-3,1', 2.9, 3.1], ['soltada 3,22-3,35', 3.22, 3.35], ['pós 3,7-3,95', 3.7, 3.95]]) {
  const rA = rms(A.saida.subarray(...jan(a, b))), rB = rms(B.saida.subarray(...jan(a, b)));
  console.log(`  ${nome.padEnd(18)} motor ${rA.toFixed(4)} -> c/turbo ${rB.toFixed(4)} = ${dB(rA, rB).toFixed(1)} dB`);
}

console.log('\n-- ASSOBIO: dominante na banda 300-3500 Hz x eixo --');
for (const [nome, a, b] of [['lenta', 0.25, 0.45], ['spool meio', 1.0, 1.2], ['spool quase', 2.0, 2.2], ['pleno', 2.9, 3.1], ['soltada', 3.22, 3.35]]) {
  const dA = domFreq(A.saida, ...jan(a, b), 300, 3500);
  const dBv = domFreq(B.saida, ...jan(a, b), 300, 3500);
  console.log(`  ${nome.padEnd(12)} motor ${String(dA).padStart(4)} Hz | c/turbo ${String(dBv).padStart(4)} Hz`);
}

console.log('\n-- BOOST / EIXO --');
let bMax = 0; for (const v of B.boost) if (v > bMax) bMax = v;
let t90 = null;
for (let k = 0; k < B.boost.length; k++) if (B.boost[k] >= 0.9 * bMax) { t90 = +(0.5 + k * 0.1).toFixed(2); break; }
console.log('  boost (100 ms):', B.boost.join(' '));
console.log('  eixo  (mil rpm):', B.eixo.map((v) => Math.round(v / 1000)).join(' '));
console.log('  boost máx', bMax.toFixed(2), '| 90% do boost em', t90, 's após o WOT (alvo GPT 0,5-1,2 s)');
console.log('\n-- DESCARGAS --');
console.log('  BOV:', B.ult.turboBov, '| surge:', B.ult.turboSurge || 0, '| boost final', B.ult.turboBoost);
