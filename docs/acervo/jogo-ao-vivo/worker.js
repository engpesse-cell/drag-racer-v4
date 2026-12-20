// O motor roda AQUI, num thread separado do áudio.
//
// Por que: no thread principal, a física disputa CPU com o desenho, com o HUD e
// com o próprio áudio — e qualquer engasgo da interface vira estalo. Aqui a física
// tem o thread só para ela, e o principal fica livre (é o que o 3D vai precisar).
//
// Contrato com o app:
//   {cmd:'load', mr, script, v}  -> {type:'loaded', ok, err, name, redline, cyls, freq}
//   {cmd:'fs', path, content}    -> escreve no FS do wasm (o .mr do carro)
//   {cmd:'call', fn, ret, types, args} -> qualquer export do núcleo (es_*)
//   {cmd:'need', n}              -> {type:'block', pcm, info} com transferência
//   {cmd:'ping'}                 -> {type:'pong'}
'use strict';

var mod = null, ptr = 0, ready = false, BLOCK = 1024;
// O worker dita o ritmo: mantem ~6 blocos na frente e para quando o worklet esta
// cheio. Antes o thread principal pedia 4 por quadro e afogava a fila.
var running = false, queued = 0, inflight = 0, MAXAHEAD = 14, msBlock = 0;

function intro() {
  return {
    name: mod.ccall('es_name', 'string', [], []),
    redline: mod.ccall('es_redline', 'number', [], []),
    cyls: mod.ccall('es_cylinders', 'number', [], []),
    freq: (typeof mod._es_get_sim_freq === 'function')
      ? mod.ccall('es_get_sim_freq', 'number', [], []) : 0,
    err: mod.ccall('es_error', 'string', [], [])
  };
}


function pump() {
  if (!running || !ready || !mod) return;
  // quantos blocos o worklet ainda aceita. Era um while com contador que subia e
  // descia no mesmo laco: condicao nunca fechava -> laco infinito, o worker parava
  // de ler os comandos (acelerador nao chegava) e so empilhava blocos.
  var budget = MAXAHEAD - queued;
  while (budget-- > 0) renderOne();
  setTimeout(pump, 8);
}

function renderOne() {
  var n = BLOCK;
  var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, n]); } catch (ex) {}
  msBlock = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  var heap = mod.HEAPF32, base = ptr >> 2;
  var out = new Float32Array(n);
  for (var k = 0; k < n; k++) out[k] = heap[base + k];
  var info = {
    rpm: mod.ccall('es_rpm', 'number', [], []),
    veh: mod.ccall('es_speed', 'number', [], []),
    torque: mod.ccall('es_torque', 'number', [], []),
    power: mod.ccall('es_power', 'number', [], []),
    redline: mod.ccall('es_redline', 'number', [], []),
    ms: msBlock
  };
  inflight--;
  self.postMessage({ type: 'block', pcm: out, info: info }, [out.buffer]);
}

self.onmessage = function (e) {
  var d = e.data || {};

  if (d.cmd === 'load') {
    (async function () {
      try {
        importScripts('engine_sim.js?v=' + (d.v || ''));
        mod = await createEngineSim({
          print: function () {},
          printErr: function (s) { console.warn(s); },
          locateFile: function (p) { return p + '?v=' + (d.v || ''); }
        });
        mod.FS.chdir('/');
        if (d.script) mod.FS.writeFile('/assets/web_main.mr', d.script);
        var ok = mod.ccall('es_load', 'number', ['string', 'string'],
                           [d.mr, '/assets/web_main.mr']);
        ptr = mod._malloc(BLOCK * 4);
        ready = true;
        var i = intro();
        self.postMessage({
          type: 'loaded', ok: ok, err: i.err, name: i.name,
          redline: i.redline, cyls: i.cyls, freq: i.freq
        });
      } catch (ex) {
        self.postMessage({ type: 'loaded', ok: 0, err: 'worker: ' + String(ex) });
      }
    })();
    return;
  }

  if (d.cmd === 'fs') {
    try { if (mod) mod.FS.writeFile(d.path, d.content); } catch (ex) {}
    return;
  }

  if (d.cmd === 'call') {
    if (!mod) return;
    try {
      mod.ccall(d.fn, d.ret || null, d.types || [], d.args || []);
    } catch (ex) {
      self.postMessage({ type: 'err', msg: d.fn + ': ' + String(ex) });
    }
    return;
  }

  if (d.cmd === 'start') { running = true; pump(); return; }
  if (d.cmd === 'q') { queued = d.n | 0; return; }

  if (d.cmd === 'need') {
    if (!ready || !mod) {
      var zero = new Float32Array(d.n || BLOCK);
      self.postMessage({ type: 'block', pcm: zero, info: { rpm: 0, veh: 0, torque: 0, power: 0, redline: 0 } },
                       [zero.buffer]);
      return;
    }
    var n = BLOCK;
    try { mod.ccall('es_render', 'number', ['number', 'number'], [ptr, n]); } catch (ex) {}
    var heap = mod.HEAPF32, base = ptr >> 2;
    var out = new Float32Array(n);
    for (var k = 0; k < n; k++) out[k] = heap[base + k];
    // `need` alimenta a telemetria do painel ES. Nada de estimativa: sai tudo
    // dos exports novos do núcleo (es_map_pa, es_air_scfm, es_ve, ...).
    // typeof guarda: se o wasm em cache for o antigo, o painel mostra o que tem
    // em vez de quebrar o som.
    function call(fn, ret, types, args) {
      if (typeof mod['_' + fn] !== 'function') return null;
      try { return mod.ccall(fn, ret, types || [], args || []); } catch (ex) { return null; }
    }
    function n0(fn) { var v = call(fn, 'number', [], []); return v === null ? undefined : v; }

    var cut = [];
    var ncyl = mod.ccall('es_cylinders', 'number', [], []);
    for (var c = 0; c < ncyl && c < 16; c++) {
      var okc = call('es_cylinder_ok', 'number', ['number'], [c]);
      cut.push(okc === null ? 1 : okc);
    }

    var info = {
      rpm: mod.ccall('es_rpm', 'number', [], []),
      veh: mod.ccall('es_speed', 'number', [], []),
      torque: mod.ccall('es_torque', 'number', [], []),
      power: mod.ccall('es_power', 'number', [], []),
      redline: mod.ccall('es_redline', 'number', [], []),

      // painel ES
      map: n0('es_map_pa'),
      vac: n0('es_manifold_inhg'),
      mapT: n0('es_map_temp_c'),
      scfm: n0('es_air_scfm'),
      ve: n0('es_ve'),
      afr: n0('es_afr_mass'),
      o2: call('es_exhaust_o2', 'number', ['number'], [0]),
      exMol: call('es_exhaust_now', 'number', ['number'], [0]),
      fuelKg: n0('es_fuel_burned'),
      timing: n0('es_get_timing'),
      cam: n0('es_get_cam'),
      misfire: n0('es_get_misfire'),
      angle: n0('es_cycle_angle'),
      freq: n0('es_get_sim_freq'),
      cyls: ncyl,
      torqueNm: n0('es_torque_nm'),
      powerKw: n0('es_power_kw'),
      cut: cut
    };
    self.postMessage({ type: 'block', pcm: out, info: info }, [out.buffer]);
    return;
  }

  if (d.cmd === 'ping') self.postMessage({ type: 'pong' });
};
