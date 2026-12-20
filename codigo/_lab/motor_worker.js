// motor_worker.js — engine_sim rodando no Worker (fora da thread da página).
//
// MEDIDO em 15/11 (teste A/B/C, ver _t_worker.js): o que matava a combustão era o boot antigo
//   es_set_brake(420) + es_dyno_soft(0.87) + es_starter
// Com isso o motor ficava travado em ~1.040 rpm, torque cravado em 309,8 Nm (sem queimar).
// Com o boot limpo (ignição + corte duro + limite + dyno segurando o giro) ele QUEIMA:
//   torque oscila 535..2868 Nm, giro segue o alvo do dinamômetro — dentro do Worker.
//
// Então: nada de brake, nada de dyno_soft, nada de starter. O giro vem da FÍSICA DO LAB
// (dinamômetro segurando o virabrequim no giro que a página calculou).
var BLOCK = 1024;
var CARS = {
  corvette: { mr: 'engines/atg-video-2/07_gm_ls.mr',           node: 'ls_v8',    lim: 7000 },
  ferrari:  { mr: 'engines/atg-video-2/08_ferrari_f136_v8.mr', node: 'f136_v8', lim: 9000 }
};
var mod = null, ptr = 0, ready = false, running = false;
var cfg = null, ncil = 8, limite = 7000;
var ped = 0, alvoRpm = 800, lead = 0, quebrado = false, inj = true;
var fila = 0, MAXAHEAD = 12, msBlock = 0, blocos = 0;
var rpmSim = 0, tqDyno = 0, torqueNm = 0, angulo = 0, vmotor = 0;
var nCortes = 0, cortando = false, reg = [];

importScripts('/engine_sim.js?v=' + Date.now());

function g(fn) { try { return mod.ccall(fn, 'number', [], []); } catch (e) { return null; } }
function g1(fn, x) { try { return mod.ccall(fn, 'number', ['number'], [x]); } catch (e) { return null; } }
function v(fn, args) { try { mod.ccall(fn, null, (args || []).map(function () { return 'number'; }), args || []); } catch (e) {} }
function anota(o) { reg.push(o); if (reg.length > 60) reg.shift(); }

// RETRY DO PACOTE (17/11): "es_load: compile failed" no aparelho do dono era o engine_sim.data
// truncado/velho no cache do navegador. Na 2ª tentativa eu forço cache:'reload' e recrio o
// módulo. Um retry, sem mudar mais nada do que já funcionava.
async function boot(carro, tent) {
  cfg = CARS[carro] || CARS.corvette;
  if (tent) { try { await fetch('/engine_sim.data', { cache: 'reload' }); } catch (e) {} }
  mod = await createEngineSim({ locateFile: function (f) { return '/' + f; }, print: function () {}, printErr: function () {} });
  if (mod && mod.then) mod = await mod;
  if (!mod || !mod.FS || !mod.ccall) throw new Error('modulo sem FS/ccall');
  try { mod.FS.chdir('/'); } catch (e) {}
  var r = await fetch('/' + cfg.mr + '?v=' + Date.now());
  if (!r.ok) throw new Error('.mr http ' + r.status);
  var txt = await r.text();
  try { mod.FS.mkdirTree('/assets/' + cfg.mr.split('/').slice(0, -1).join('/')); } catch (e) {}
  mod.FS.writeFile('/assets/' + cfg.mr, txt);
  mod.FS.writeFile('/assets/web_main.mr',
    'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + cfg.mr +
    '"\nuse_default_theme()\nset_engine(' + cfg.node + '())\n');
  var ok = mod.ccall('es_load', 'number', ['string', 'string'], ['/assets/' + cfg.mr, '/assets/web_main.mr']);
  if (!ok) throw new Error('es_load falhou: ' + mod.ccall('es_error', 'string', [], []));

  mod.ccall('es_set_sim_freq', 'number', ['number'], [4500]);
  v('es_ignition', [1]);
  v('es_set_soft_cut', [0]);            // corte DURO: é o que dá o bap-bap do limitador
  v('es_set_rev_limit', [cfg.lim - 90]);
  v('es_set_misfire', [0]);
  v('es_set_dyno', [1, 900]);           // dinamômetro segurando a marcha lenta
  v('es_set_throttle', [0.10]);
  ptr = mod._malloc(BLOCK * 4);
  ncil = g('es_cylinders') || 8;
  limite = cfg.lim;
  for (var i = 0; i < 90; i++) mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]);
  ready = true;
  return { nome: mod.ccall('es_name', 'string', [], []), ncil: ncil, lim: limite,
           freq: g('es_get_sim_freq'), redline: g('es_redline') };
}

function aplica() {
  if (!ready) return;
  var alvo = Math.max(0, Math.min(9500, Math.round(alvoRpm + lead)));
  v('es_set_dyno', [1, alvo]);
  var thr = ped > 0.02 ? (0.12 + 0.88 * ped) : 0.10;
  v('es_set_throttle', [thr]);
  anota({ t: Date.now(), alvo: alvo, ped: +ped.toFixed(2), rpm: Math.round(rpmSim) });
}

function renderOne() {
  aplica();
  var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, BLOCK]); } catch (e) {}
  msBlock = msBlock * 0.8 + ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 0.2;
  blocos++;
  var heap = mod.HEAPF32, base = ptr >> 2, pcm = new Float32Array(BLOCK);
  for (var k = 0; k < BLOCK; k++) pcm[k] = heap[base + k];
  rpmSim = g('es_rpm') || 0;
  tqDyno = g('es_torque') || 0;
  torqueNm = g('es_torque_nm') || 0;
  angulo = g('es_cycle_angle') || 0;
  var ec = g('es_get_rev_limit') || limite;
  if (rpmSim >= ec - 40) { if (!cortando) { cortando = true; nCortes++; } }
  else if (cortando && rpmSim < ec - 180) cortando = false;
  self.postMessage({ type: 'block', pcm: pcm,
    info: { rpm: rpmSim, torque: torqueNm, tqDyno: tqDyno, angulo: angulo, ms: msBlock,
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
      var info;
      try {
        info = await boot(d.carro, 0);
      } catch (e1) {
        // segunda chance com pacote baixado de novo
        mod = null; ptr = 0; ready = false;
        info = await boot(d.carro, 1);
      }
      self.postMessage({ type: 'ready', info: info });
    } else if (d.cmd === 'start') {
      running = true; fila = 0; pump();
    } else if (d.cmd === 'tick') {
      alvoRpm = d.rpm || 0; ped = d.ped || 0; quebrado = !!d.quebrado;
      if (d.limite && d.limite !== limite) { limite = d.limite; v('es_set_rev_limit', [limite - 90]); }
      lead = Math.max(0, Math.min(260, d.lead || 0));   // adiantamento do alvo (compensa o atraso do dyno)
      var injDesejada = !d.quebrado;
      if (injDesejada !== inj) { inj = injDesejada; v('es_set_misfire', [inj ? 0 : 1]); }
    } else if (d.cmd === 'q') {
      fila = d.n || 0;
    } else if (d.cmd === 'probe') {
      self.postMessage({ type: 'probe', dados: {
        rpm: g('es_rpm'), thr: g('es_throttle'), tq: g('es_torque'), tqNm: g('es_torque_nm'),
        power: g('es_power'), redline: g('es_redline'), revLimit: g('es_get_rev_limit'),
        freq: g('es_get_sim_freq'), afr: g('es_afr_mass'), ve: g('es_ve'), map: g('es_map_pa'),
        alvo: Math.round(alvoRpm), ped: ped, blocos: blocos, ms: msBlock,
        cyl: (function () { var a = []; for (var c = 0; c < ncil; c++) a.push(g1('es_cylinder_ok', c)); return a; })()
      } });
    } else if (d.cmd === 'log') {
      self.postMessage({ type: 'log', dados: reg.slice(-40) });
    } else if (d.cmd === 'call') {
      v(d.fn, d.args || []);
    }
  } catch (err) {
    self.postMessage({ type: 'erro', erro: (err && err.message) || String(err) });
  }
};
