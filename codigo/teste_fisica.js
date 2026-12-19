// teste_fisica.js — bancada de linha de comando da fisica (sem navegador).
// Mede ET em 402 m, velocidade na meta e 0-100 km/h para cada motor do catalogo.
// Uso: node teste_fisica.js [id]
var fs = require('fs');
global.window = {};
require('./fisica.js');
var Fisica = global.window.Fisica;

var curvas = JSON.parse(fs.readFileSync(__dirname + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(__dirname + '/engines.json', 'utf8'));

function roda(id, opts) {
  opts = opts || {};
  var c = curvas[id];
  var m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  if (!c) return null;
  var carro = Fisica.cria({
    curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl,
    mu: opts.mu || 1.20, nitroHp: opts.nitro === false ? 0 : 0, nitroKg: 0
  });
  carro.reinicia();
  var dt = 0.002, t = 0, dist = opts.dist || 402;
  var et = null, trap = 0, t100 = null, marchas = [], maxRpm = 0, bog = 0;
  var PASSOU = false;
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (carro.s.rpm > maxRpm) maxRpm = carro.s.rpm;
    if (carro.s.rpm < 700) bog += dt;
    if (marchas[marchas.length - 1] !== carro.s.marcha) marchas.push(carro.s.marcha);
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (et === null && carro.s.x >= dist) { et = t; trap = carro.s.v * 3.6; break; }
  }
  return {
    id: id, nome: c.nome, et: et, trap: trap, t100: t100, maxRpm: Math.round(maxRpm),
    marchas: marchas.join('>'), bog: +bog.toFixed(2),
    cfg: { final: +carro.cfg.final.toFixed(2), marchas: carro.cfg.marchas.length,
           trocaEm: carro.cfg.trocaEm.map(function (v) { return Math.round(v); }),
           tcap: Math.round(carro.cfg.Tcap) }
  };
}

var alvo = process.argv[2];
var ids = alvo ? [alvo] : Object.keys(curvas);
console.log('id        motor                          ET      km/h   0-100  marchas   maxRPM  bog');
ids.forEach(function (id) {
  var r = roda(id);
  if (!r) { console.log(id, 'sem curva'); return; }
  console.log(
    (r.id + '        ').slice(0, 10) +
    (r.nome + '                              ').slice(0, 31) +
    (r.et ? r.et.toFixed(3) : '  --  ') + '  ' +
    (r.trap ? r.trap.toFixed(0).padStart(4) : '   0') + '   ' +
    (r.t100 ? r.t100.toFixed(2) : ' -- ') + '   ' +
    (r.marchas + '        ').slice(0, 9) + '  ' +
    String(r.maxRpm).padStart(5) + '  ' + r.bog
  );
});
