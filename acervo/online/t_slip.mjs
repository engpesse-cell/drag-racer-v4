// mede patinagem (roda traseira "escapando") da Hayabusa no fisica.js real
import fs from 'fs';
import vm from 'vm';

const src = fs.readFileSync('/var/www/bancada/fisica.js', 'utf8');
const ctx = { window: {}, console, Math, Date, performance: { now: () => Date.now() }, Float32Array, Float64Array, Object, Array, isNaN, isFinite, parseFloat, parseInt };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);

const FICHA = (await import('file:///var/www/bancada/carros/hayabusa.js')).default;
const c = Object.assign({}, FICHA, { redline: FICHA.corte, cilindros: 4 });
const F = ctx.Fisica.cria(c);

const PASSO = 0.002;
let slipMax = 0, slipSoma = 0, n = 0, tPat = 0, amostras = [];
for (let t = 0; t < 12; t += PASSO) {
  F.passo(PASSO, 1.0, 0, 1);   // gas 100%, sem freio
  const s = F.s;
  if (t > 0.15) {
    const slipC = (s.wRoda * c.R - s.v);
    const slipRel = Math.abs(slipC) / Math.max(1, Math.abs(s.v));
    n++; slipSoma += Math.abs(slipC);
    if (Math.abs(slipC) > slipMax) slipMax = Math.abs(slipC);
    if (s.patinando) tPat += PASSO;
    if (amostras.length < 14 && Math.abs(t % 1) < PASSO) amostras.push({ t: +t.toFixed(2), v: +(s.v * 3.6).toFixed(1), mar: s.marcha, rpm: Math.round(s.rpm), slipV: +slipC.toFixed(2), pat: !!s.patinando });
  }
}
console.log('busa  slipMax(m/s)', slipMax.toFixed(2), ' slipMedio', (slipSoma / n).toFixed(2), ' tempoPatinando', tPat.toFixed(2) + 's', ' fracao', (tPat / 12 * 100).toFixed(0) + '%');
console.log(JSON.stringify(amostras));
