// diff_dos_dois_testes.js — por que dois bancos dão piscas diferentes? Compara o cfg.
var fs = require('fs');
global.window = {};
require('/root/arrancada/fisica.js');
var Fisica = global.window.Fisica;
var curvas = JSON.parse(fs.readFileSync('/root/arrancada/curvas.json', 'utf8'));
var catalogo = JSON.parse(fs.readFileSync('/root/arrancada/carros.json', 'utf8')).carros;

function aplicaCaixa(fis, carro) {
  var cfg = fis.cfg, base = cfg.marchas.slice(), m = carro.marchas.slice();
  cfg.marchas = m;
  cfg.final = Math.max(2.2, Math.min(9.0, cfg.final * (base[0] / m[0])));
  var tr = [], g, rpm, a, b, melhor;
  for (g = 0; g < m.length - 1; g++) {
    melhor = cfg.redline * 0.95;
    for (rpm = cfg.redline * 0.55; rpm <= cfg.redline; rpm += 100) {
      a = Fisica.interp(cfg.curva, rpm) * m[g];
      b = Fisica.interp(cfg.curva, rpm * m[g + 1] / m[g]) * m[g + 1];
      if (b >= a) { melhor = rpm; break; }
    }
    tr.push(Math.min(cfg.redline * 0.97, Math.max(cfg.redline * 0.6, melhor)));
  }
  tr.push(cfg.redline * 0.97);
  cfg.trocaEm = tr;
}

function monta(id, extras) {
  var c = curvas[id], car = catalogo.find(function (x) { return x.motor === id || x.id === id; });
  var cfg = { curva: c.curva, redline: car.corte, massa: car.kg, cilindros: c.cyl, mu: 1.20 };
  Object.assign(cfg, extras || {});
  var fis = Fisica.cria(cfg);
  aplicaCaixa(fis, car); fis.reinicia();
  return fis;
}

function roda(id, extras) {
  var fis = monta(id, extras), dt = 0.002, t = 0, pedal = 0, blocos = [], ini = null, pico = 0;
  while (t < 2.4) { pedal = Math.min(1, pedal + dt / 0.12); fis.passo(dt, { pedal: pedal, emb: 0 }); t += dt; }
  var t0 = t;
  while (t <= t0 + 1.6) {
    pedal = Math.min(1, pedal + dt / 0.12);
    fis.passo(dt, { pedal: pedal, emb: 'auto', marchaAlvo: null });
    t += dt;
    if (Math.abs(fis.s.slip) > pico) pico = Math.abs(fis.s.slip);
    if (fis.s.patinando) { if (ini === null) ini = Math.round((t - t0) * 1000); }
    else if (ini !== null) { blocos.push([ini, Math.round((t - t0) * 1000)]); ini = null; }
  }
  return { blocos: blocos, pico: +pico.toFixed(3), final: +fis.cfg.final.toFixed(3),
           marchas: fis.cfg.marchas.join('/'), Tcap: Math.round(fis.cfg.Tcap), picoTq: Math.round(fis.cfg.picoTq),
           massa: fis.cfg.massa, roda: fis.cfg.roda };
}

['civic', 'vr6'].forEach(function (id) {
  console.log(id, 'sem nitro:', JSON.stringify(roda(id, {})));
  console.log(id, 'com nitro cfg:', JSON.stringify(roda(id, { nitroHp: 100, nitroKg: 2.4 })));
});
