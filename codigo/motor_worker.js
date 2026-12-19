// motor_worker.js — engine_sim no Worker, para QUALQUER motor do catalogo.
//
// Base: /_lab/motor_worker.js (medido em 15/11: o boot limpo — ignicao + corte duro +
// limite + dyno segurando o giro — e' o que faz o motor QUEIMAR dentro do Worker).
// A diferenca aqui: o .mr e o no publico vem por mensagem, entao o mesmo worker serve
// os 20 motores do catalogo sem recarregar o wasm.
var BLOCK = 1024;
var mod = null, ptr = 0, ready = false, running = false;
var cfg = null, ncil = 8, limite = 7000;
var ped = 0, alvoRpm = 850, lead = 0;
var fila = 0, MAXAHEAD = 12, msBlock = 0, blocos = 0;
var rpmSim = 0, torqueNm = 0, angulo = 0, nCortes = 0, cortando = false, falhaRender = 0;

importScripts('/diag.js');
importScripts('/engine_sim.js?v=' + Date.now());

function g(fn) { try { return mod.ccall(fn, 'number', [], []); } catch (e) { falhou('motor:' + fn, e); return 0; } }
function v(fn, args) {
  try { mod.ccall(fn, null, (args || []).map(function () { return 'number'; }), args || []); }
  catch (e) { falhou('motor:' + fn, e); }
}

async function boot(d) {
  // TEMPOS DE BOOT por fase (infra): o boot do motor era 24-25 s de relogio e nao se sabia
  // onde. Medido dentro do worker: modulo wasm, .data, script .mr, es_load e aquecimento.
  var T = { t0: performance.now(), modulo: 0, mr: 0, load: 0, aquece: 0, total: 0 };
  if (!mod) {
    mod = await createEngineSim({ locateFile: function (f) { return '/' + f; },
                                  print: function () {}, printErr: function () {} });
    if (mod && mod.then) mod = await mod;
    if (!mod || !mod.FS || !mod.ccall) throw new Error('modulo sem FS/ccall');
    ptr = mod._malloc(BLOCK * 4);
    T.modulo = Math.round(performance.now() - T.t0);
  }
  cfg = { mr: d.mr, node: d.node, lim: d.lim || 7000 };
  try { mod.FS.chdir('/'); } catch (e) { falhou('fs:chdir', e); }
  var tMr = performance.now();
  var r = await fetch('/' + cfg.mr + '?v=1');
  if (!r.ok) throw new Error('.mr http ' + r.status);
  var txt = await r.text();
  var dir = cfg.mr.split('/').slice(0, -1).join('/');
  try { mod.FS.mkdirTree('/assets/' + dir); } catch (e) { falhou('fs:mkdir ' + dir, e); }
  mod.FS.writeFile('/assets/' + cfg.mr, txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + cfg.mr +
    '"\nuse_default_theme()\nset_engine(' + cfg.node + '())\n');
  T.mr = Math.round(performance.now() - tMr);

  var tLoad = performance.now();
  var ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/' + cfg.mr, '/assets/web_main.mr']);
  if (!ok) throw new Error('es_load falhou: ' + mod.ccall('es_error', 'string', [], []));
  T.load = Math.round(performance.now() - tLoad);

  mod.ccall('es_set_sim_freq', 'number', ['number'], [4500]);
  v('es_ignition', [1]);
  v('es_set_soft_cut', [0]);          // corte DURO: e' o que da' o bap-bap do limitador
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_misfire', [0]);
  v('es_set_dyno', [1, 850]);
  v('es_set_throttle', [0.10]);
  ncil = g('es_cylinders') || 8;
  limite = cfg.lim;
  var tAq = performance.now();
  for (var i = 0; i < 90; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  T.aquece = Math.round(performance.now() - tAq);
  T.total = Math.round(performance.now() - T.t0);
  ready = true;
  return { nome: mod.ccall('es_name', 'string', [], []), ncil: ncil, lim: limite,
           redline: g('es_redline'), freq: g('es_get_sim_freq'), tempos: T };
}

function aplica() {
  if (!ready) return;
  var alvo = Math.max(0, Math.min(19000, Math.round(alvoRpm + lead)));
  v('es_set_dyno', [1, alvo]);
  v('es_set_throttle', [ped > 0.02 ? (0.12 + 0.88 * ped) : 0.10]);
}

function renderOne() {
  aplica();
  var t0 = performance.now();
  try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); }
  catch (e) { if (!falhaRender) { falhaRender = 1; falhou('render:es_render', e); } }  // registra uma vez: 40 blocos/s nao podem virar 40 avisos
  msBlock = msBlock * 0.8 + (performance.now() - t0) * 0.2;
  blocos++;
  var heap = mod.HEAPF32, base = ptr >> 2, pcm = new Float32Array(BLOCK);
  for (var k = 0; k < BLOCK; k++) pcm[k] = heap[base + k];
  rpmSim = g('es_rpm');
  torqueNm = g('es_torque_nm');
  angulo = g('es_cycle_angle');
  var ec = g('es_get_rev_limit') || limite;
  if (rpmSim >= ec - 40) { if (!cortando) { cortando = true; nCortes++; } }
  else if (cortando && rpmSim < ec - 180) cortando = false;
  self.postMessage({ type: 'block', pcm: pcm,
    info: { rpm: rpmSim, torque: torqueNm, angulo: angulo, ms: msBlock,
            cortando: cortando ? 1 : 0, nCortes: nCortes, blocos: blocos } }, [pcm.buffer]);
}

function pump() {
  if (!running || !ready) return;
  var n = 0;
  while (fila < MAXAHEAD && n < 6) { renderOne(); n++; }
  setTimeout(pump, 4);
}

self.onmessage = async function (e) {
  var d = e.data || {};
  try {
    if (d.cmd === 'boot') {
      var info = await boot(d);
      self.postMessage({ type: 'ready', info: info });
    } else if (d.cmd === 'start') {
      running = true; fila = 0; pump();
    } else if (d.cmd === 'tick') {
      alvoRpm = d.rpm || 0; ped = d.ped || 0;
      if (d.limite && d.limite !== limite) { limite = d.limite; v('es_set_rev_limit', [limite - 90]); }
      lead = Math.max(0, Math.min(260, d.lead || 0));
    } else if (d.cmd === 'q') {
      fila = d.n || 0;
    } else if (d.cmd === 'call') {
      v(d.fn, d.args || []);
    }
  } catch (err) {
    self.postMessage({ type: 'erro', erro: (err && err.message) || String(err) });
  }
};
