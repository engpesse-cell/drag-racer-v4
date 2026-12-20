// onde_a_fisica_patina.js — varre a corrida inteira procurando patinagem SUSTENTADA (>100 ms).
// Cenários: largada normal, nitro logo após o verde, nitro na 1ª a baixa velocidade,
// trocas de marcha com embreagem automática. Só leitura de fisica.js.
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

function roda(id, cenario) {
  var c = curvas[id], car = catalogo.find(function (x) { return x.motor === id || x.id === id; });
  var fis = Fisica.cria({ curva: c.curva, redline: car.corte, massa: car.kg, cilindros: c.cyl, mu: 1.20,
                          nitroHp: Math.round((c.hp || 160) * 0.28), nitroKg: 2.4 });
  aplicaCaixa(fis, car); fis.reinicia();
  var dt = 0.002, t = 0, pedal = 0, blocos = [], ini = null, pico = 0, rpmIni = 0;
  while (t < 2.4) { pedal = Math.min(1, pedal + dt / 0.12); fis.passo(dt, { pedal: pedal, emb: 0 }); t += dt; }
  var t0 = t, troca = false;
  while (t < t0 + 12) {
    pedal = Math.min(1, pedal + dt / 0.12);
    var alvo = null;
    if (!troca && fis.s.emTroca <= 0 && fis.s.rpm > fis.cfg.trocaEm[fis.s.marcha - 1] && fis.s.marcha < fis.cfg.marchas.length) {
      alvo = fis.s.marcha + 1; troca = true;
    } else if (troca && fis.s.emTroca <= 0) troca = false;
    var nitro = false;
    var tv = t - t0;
    if (cenario === 'nitro_verde') nitro = tv > 0.2;
    else if (cenario === 'nitro_baixa') nitro = tv > 0.05 && tv < 1.2;
    else if (cenario === 'nitro_meio') nitro = tv > 0.55 * 5;
    fis.passo(dt, { pedal: pedal, emb: 'auto', marchaAlvo: alvo, nitro: nitro });
    t += dt;
    if (Math.abs(fis.s.slip) > pico) pico = Math.abs(fis.s.slip);
    if (fis.s.patinando) {
      if (ini === null) { ini = t - t0; rpmIni = Math.round(fis.s.rpm); }
    } else if (ini !== null) { blocos.push({ de: Math.round(ini * 1000), ate: Math.round((t - t0) * 1000), rpm: rpmIni }); ini = null; }
  }
  return { id: id, cenario: cenario, slip_max: +pico.toFixed(3),
           blocos: blocos, sust_ms: blocos.reduce(function (s, b) { return s + (b.ate - b.de); }, 0) };
}

var ids = ['civic', 'vr6', 'shovel', 'kohler'];
['largada', 'nitro_verde', 'nitro_baixa', 'nitro_meio'].forEach(function (cen) {
  ids.forEach(function (id) {
    var r = roda(id, cen);
    console.log('%-8s %-12s slipMax %.3f · patinagem sustentada %4d ms · %s',
      r.id, r.cenario, r.slip_max, r.sust_ms, JSON.stringify(r.blocos.slice(0, 4)));
  });
});
