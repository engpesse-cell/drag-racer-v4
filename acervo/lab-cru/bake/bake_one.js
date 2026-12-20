// BANCO DE SOM DO ENGINE_SIM (pré-renderização OFFLINE)
// Roda o engine_sim no Node (sem navegador, sem placa de som) e grava PCM Float32 por célula
// da grade giro × carga. Nada é sintetizado por nós: é o próprio engine_sim, calculado antes.
// Uso: node bake_one.js <rpm> <throttle 0..1> <segundos> <dinamicaHz> <saida.wav>
const path = require('path');
const fs = require('fs');
const createEngineSim = require('/var/www/bancada/engine_sim.js');

const MR = '/var/www/bancada/engines/atg-video-2/08_ferrari_f136_v8.mr';
const NODE = 'f136_v8';

function wav(amostras, taxa) {                  // mono 16-bit
  const n = amostras.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(taxa, 24); buf.writeUInt32LE(taxa * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let v = Math.max(-1, Math.min(1, amostras[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}

(async () => {
  const rpm = +process.argv[2] || 3000;
  const thr = +process.argv[3] || 0.6;
  const seg = +process.argv[4] || 3;
  const din = +process.argv[5] || 4500;
  const out = process.argv[6] || '/tmp/bake_one.wav';

  // O build é web-only: o carregador do .data usa XMLHttpRequest, que não existe no Node.
  // getPreloadedPackage entrega o pacote já em memória e o XHR nem é tocado (medido).
  let mod = createEngineSim({
    locateFile: (f) => path.isAbsolute(f) ? f : path.join('/var/www/bancada', f),
    getPreloadedPackage: (nome) => {
      const cam = path.isAbsolute(nome) ? nome : path.join('/var/www/bancada', nome);
      const b = fs.readFileSync(cam);
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    },
    print: () => {}, printErr: () => {}
  });
  if (mod && mod.then) mod = await mod;
  if (!mod || !mod.FS || !mod.ccall) throw new Error('sem FS/ccall');
  try { mod.FS.chdir('/'); } catch (e) {}

  // espera o pacote (engine_sim.data) popular o FS
  for (let i = 0; i < 100; i++) {
    try { mod.FS.stat('/assets/engine_sim.mr'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); }
  }
  const txt = fs.readFileSync(MR, 'utf8');
  try { mod.FS.mkdirTree('/assets/engines/atg-video-2'); } catch (e) {}
  mod.FS.writeFile('/assets/engines/atg-video-2/08_ferrari_f136_v8.mr', txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "engines/atg-video-2/08_ferrari_f136_v8.mr"\n' +
    'use_default_theme()\nset_engine(' + NODE + '())\n');
  const ok = mod.ccall('es_load', 'number', ['string', 'string'],
    ['/assets/engines/atg-video-2/08_ferrari_f136_v8.mr', '/assets/web_main.mr']);
  if (!ok) throw new Error('es_load: ' + mod.ccall('es_error', 'string', [], []));

  const v = (fn, a) => mod.ccall(fn, 'number', a.map(() => 'number'), a);
  v('es_set_sim_freq', [din]);
  v('es_ignition', [1]);
  v('es_set_soft_cut', [0]);
  v('es_set_rev_limit', [9000 - 90]);
  v('es_set_misfire', [0]);
  v('es_set_dyno', [1, rpm]);
  mod.ccall('es_set_throttle', 'number', ['number'], [thr]);

  const BLOCK = 512, ptr = mod._malloc(BLOCK * 4);
  const taxa = 44100;
  // aquecimento: a dinâmica do engine_sim precisa assentar antes de gravar
  const t0 = Date.now();
  const aquece = Math.round(taxa * 1.5 / BLOCK);
  for (let i = 0; i < aquece; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  const tAq = Date.now() - t0;

  const total = Math.round(taxa * seg / BLOCK);
  const amostras = new Float32Array(total * BLOCK);
  const t1 = Date.now();
  let rpmSoma = 0, rpmN = 0, pico = 0, sq = 0;
  for (let b = 0; b < total; b++) {
    mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
    const base = ptr >> 2, H = mod.HEAPF32;
    for (let i = 0; i < BLOCK; i++) {
      const x = H[base + i];
      amostras[b * BLOCK + i] = x;
      const ax = Math.abs(x); if (ax > pico) pico = ax; sq += x * x;
    }
    rpmSoma += v('es_rpm', []); rpmN++;
  }
  const msRender = Date.now() - t1;
  const rms = Math.sqrt(sq / amostras.length);
  fs.writeFileSync(out, wav(amostras, taxa));
  console.log(JSON.stringify({
    rpm_alvo: rpm, throttle: thr, dinamica: din, segundos: seg,
    rpm_medio: +(rpmSoma / rpmN).toFixed(1),
    pico: +pico.toFixed(4), rms: +rms.toFixed(4),
    pico_dBFS: +(20 * Math.log10(pico || 1e-9)).toFixed(1),
    rms_dBFS: +(20 * Math.log10(rms || 1e-9)).toFixed(1),
    ms_aquecimento: tAq, ms_gravacao: msRender,
    vezes_tempo_real: +((msRender / 1000) / seg).toFixed(2),
    bytes: fs.statSync(out).size, arquivo: out
  }, null, 1));
})();
