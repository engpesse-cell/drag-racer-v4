// _t_worker.js — teste isolado: o engine_sim QUEIMA dentro do Worker com qual boot?
importScripts('/engine_sim.js?v=' + Date.now());
var BLOCK = 1024, mod = null, ptr = 0;
var CFG = { mr: 'engines/atg-video-2/07_gm_ls.mr', node: 'ls_v8' };

function g(fn) { try { return mod.ccall(fn, 'number', [], []); } catch (e) { return null; } }
function v(fn, args) { try { mod.ccall(fn, null, (args || []).map(function () { return 'number'; }), args || []); } catch (e) {} }

async function boot(variante) {
  mod = await createEngineSim({ locateFile: function (f) { return '/' + f; }, print: function () {}, printErr: function () {} });
  if (mod && mod.then) mod = await mod;
  try { mod.FS.chdir('/'); } catch (e) {}
  var r = await fetch('/' + CFG.mr + '?v=' + Date.now());
  var txt = await r.text();
  try { mod.FS.mkdirTree('/assets/' + CFG.mr.split('/').slice(0, -1).join('/')); } catch (e) {}
  mod.FS.writeFile('/assets/' + CFG.mr, txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + CFG.mr +
    '"\nuse_default_theme()\nset_engine(' + CFG.node + '())\n');
  var ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/' + CFG.mr, '/assets/web_main.mr']);
  mod.ccall('es_set_sim_freq', 'number', ['number'], [4500]);
  ptr = mod._malloc(BLOCK * 4);

  if (variante === 'A') {                 // igual ao motor_main.js (que queima na thread principal)
    v('es_ignition', [1]); v('es_set_soft_cut', [0]); v('es_set_rev_limit', [7000]); v('es_set_misfire', [0]);
    v('es_set_dyno', [1, 900]); v('es_set_throttle', [0.10]);
  } else if (variante === 'B') {          // A + arranque (starter)
    v('es_ignition', [1]); v('es_set_dyno', [1, 760]); v('es_set_throttle', [0.30]);
    v('es_set_brake', [420]); v('es_set_dyno', [1, 760]); v('es_starter', [1]);
    for (var i = 0; i < 62; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
    v('es_starter', [0]); v('es_set_dyno', [1, 900]);
  } else if (variante === 'C') {          // A + brake/dyno_soft/roller/clutch (receita da bancada)
    v('es_ignition', [1]); v('es_set_brake', [420]); v('es_dyno_soft', [0.87, 0.113]);
    v('es_set_dyno', [1, 900]); v('es_set_roller', [0, 0, 0]); v('es_set_clutch', [0]);
    v('es_set_throttle', [0.10]);
  }
  for (var k = 0; k < 90; k++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  return ok;
}

function amostra(n) {
  var a = [];
  for (var i = 0; i < n; i++) {
    mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
    a.push({ rpm: Math.round(g('es_rpm')), tq: +(+g('es_torque') || 0).toFixed(1) });
  }
  return a;
}

self.onmessage = async function (e) {
  var d = e.data || {};
  if (d.cmd === 'testar') {
    try {
      var ok = await boot(d.variante);
      // 1) marcha lenta
      var idle = amostra(30);
      // 2) WOT: pede 5000 rpm no dinamometro
      v('es_set_dyno', [1, 5000]); v('es_set_throttle', [1]);
      var wot = amostra(60);
      self.postMessage({ ok: ok, nome: g('es_name') || mod.ccall('es_name', 'string', [], []),
                         idle: idle, wot: wot });
    } catch (err) {
      self.postMessage({ erro: (err && err.message) || String(err) });
    }
  }
};
