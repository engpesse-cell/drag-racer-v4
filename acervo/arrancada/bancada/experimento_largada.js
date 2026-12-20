// experimento_largada.js — três formas de soltar a embreagem no verde, com a física do jogo.
// Só leitura: serve para saber QUAL largada produz patinagem medida (não inventada).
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

function roda(id, modo) {
  var c = curvas[id], car = catalogo.find(function (x) { return x.motor === id || x.id === id; });
  var carro = Fisica.cria({ curva: c.curva, redline: car.corte, massa: car.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  aplicaCaixa(carro, car); carro.reinicia();
  var dt = 0.002, t = 0, pedal = 0;
  while (t < 2.4) { pedal = Math.min(1, pedal + dt / 0.12); carro.passo(dt, { pedal: pedal, emb: 0 }); t += dt; }
  var rpmVerde = Math.round(carro.s.rpm), t0 = t, pico = 0, patMs = 0, blocos = [], ini = null, rpmPat = 0;
  while (t <= t0 + 2.0) {
    pedal = Math.min(1, pedal + dt / 0.12);
    var emb = modo === 'auto' ? 'auto' : (modo === 'cheia' ? 1 : 0.5);
    carro.passo(dt, { pedal: pedal, emb: emb });
    t += dt;
    if (modo !== 'auto' && t > t0 + (modo === 'meia' ? 0.35 : 0)) { /* engate comandado */ }
    if (Math.abs(carro.s.slip) > pico) pico = Math.abs(carro.s.slip);
    if (carro.s.patinando) {
      patMs += dt * 1000;
      if (ini === null) { ini = Math.round((t - t0) * 1000); rpmPat = Math.round(carro.s.rpm); }
    } else if (ini !== null) { blocos.push({ de: ini, ate: Math.round((t - t0) * 1000), rpm: rpmPat }); ini = null; }
  }
  if (ini !== null) blocos.push({ de: ini, ate: 2000, rpm: rpmPat });
  return { id: id, modo: modo, rpm_verde: rpmVerde, slip_max: +pico.toFixed(3),
           pat_ms: Math.round(patMs), rpm_entrada: rpmPat, blocos: blocos,
           v_2s: +carro.s.v.toFixed(1) };
}

var ids = ['civic', 'vr6', 'shovel', 'kohler'];
console.log('%-8s %-6s %8s %8s %8s %8s %6s', 'carro', 'modo', 'rpmVerde', 'slipMax', 'patMs', 'rpmPat', 'v2s');
ids.forEach(function (id) {
  ['auto', 'meia', 'cheia'].forEach(function (modo) {
    var r = roda(id, modo);
    console.log('%-8s %-6s %8d %8.3f %8d %8d %6.1f  %s', r.id, r.modo, r.rpm_verde, r.slip_max, r.pat_ms, r.rpm_entrada, r.v_2s,
      JSON.stringify(r.blocos));
  });
});
