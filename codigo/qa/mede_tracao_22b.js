// Eixo 2 (motor e transmissao) do 22B: tracao RWD x AWD medida na bancada.
// uso: node qa/mede_tracao_22b.js
var fs = require('fs'), path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'fisica.js'));
var F = global.window.Fisica;

function roda(curva, redline, kg, awd, mu, dist) {
  dist = dist || 402;
  var c = F.cria({ curva: curva, redline: redline, massa: kg, cilindros: 4,
                   mu: mu || 1.20, nitroHp: 0, nitroKg: 0, awd: !!awd });
  c.reinicia();
  var dt = 0.002, t = 0, PA = false, t60 = null, k60 = null, t100 = null;
  var slipP = 0, uso = 0, n = 0;
  while (t < 60) {
    var ped = t > 0.05 ? 1 : 0, alvo = null;
    if (!PA && c.s.emTroca <= 0 && c.s.rpm > c.cfg.trocaEm[c.s.marcha - 1] &&
        c.s.marcha < c.cfg.marchas.length) { alvo = c.s.marcha + 1; PA = true; }
    else if (PA && c.s.emTroca <= 0) PA = false;
    c.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t > 0.1 && c.s.x < 18.288) { slipP = Math.max(slipP, Math.abs(c.s.slip)); uso += Math.abs(c.s.Fx) / c.cfg.FgLar; n++; }
    if (t100 === null && c.s.v * 3.6 >= 100) t100 = t;
    if (t60 === null && c.s.x >= 18.288) { t60 = t; k60 = c.s.v * 3.6; }
    if (c.s.x >= dist) {
      return { t60: t60, k60: k60, et: t, trap: c.s.v * 3.6, t100: t100,
               slipP: slipP, uso: n ? uso / n : 0, final: c.cfg.final, tcap: c.cfg.Tcap,
               fglar: c.cfg.FgLar };
    }
  }
  return null;
}

var novo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curvas.json'), 'utf8')).ej25;
var KG = 1270;
function l(rot, r) {
  if (!r) { console.log(rot + ' -- nao completou'); return; }
  console.log(rot.padEnd(26) +
    '60ft ' + r.t60.toFixed(3) + ' s (' + r.k60.toFixed(0) + ' km/h) | ET ' + r.et.toFixed(3) +
    ' s | ' + r.trap.toFixed(0) + ' km/h | 0-100 ' + (r.t100 ? r.t100.toFixed(2) : '--') +
    ' s | patina ' + (r.slipP * 100).toFixed(0) + '% | pneu ' + (r.uso * 100).toFixed(0) +
    '% | final ' + r.final.toFixed(2) + ' | Fgrip ' + Math.round(r.fglar) + ' N');
}
console.log('22B turbo (363 Nm @3200), ' + KG + ' kg, Pirelli mu 1,20 — corte 7.000\n');
l('RWD (modelo de hoje)', roda(novo.curva, 7000, KG, false));
l('AWD (4x4 do 22B)', roda(novo.curva, 7000, KG, true));
console.log('\nAWD com corte 6.500 (como o jogo roda hoje, carros.json):');
l('AWD corte 6500', roda(novo.curva, 6500, KG, true));
l('RWD corte 6500', roda(novo.curva, 6500, KG, false));

// regressao: nenhum outro carro pode mudar (todos sem awd => awd=false)
console.log('\nREGRESSAO — 8 carros do catalogo com awd=false (tem que dar igual ao de antes):');
var cur = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curvas.json'), 'utf8'));
var eng = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'engines.json'), 'utf8'));
Object.keys(cur).forEach(function (id) {
  var m = eng.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var r = roda(cur[id].curva, cur[id].redline, m.kg, false);
  console.log('  ' + id.padEnd(8) + (r ? 'ET ' + r.et.toFixed(3) + ' s | 60ft ' + r.t60.toFixed(3) + ' s' : '--'));
});
