// s20b.js — separa as causas do desvio a baixo fps:
//  (i) atraso do INPUT (pedal só entra no 1º quadro depois de 0,05 s)
//  (ii) integração / acumulador
// Roda o mesmo carro com pedal desde t=0 (sem atraso de input) em vários fps.
var fs = require('fs');
function carrega(passo) {
  var txt = fs.readFileSync('/var/www/bancada/fisica.js', 'utf8');
  txt = txt.replace(/var PASSO_FIXO = 0\.002, PASSO_TETO = 500/, 'var PASSO_FIXO = ' + passo + ', PASSO_TETO = 500');
  global.window = {}; var m = {};
  new Function('module', 'exports', 'require', txt)(m, m.exports, require);
  return global.window.Fisica;
}
var curvas = JSON.parse(fs.readFileSync('/var/www/bancada/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync('/var/www/bancada/engines.json', 'utf8'));

function roda(id, fps, pedAtraso) {
  var F = carrega(0.002);
  var c = curvas[id], m0 = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = F.cria({ curva: c.curva, redline: c.redline, massa: m0.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0 });
  carro.reinicia();
  var dtQ = 1 / fps, t = 0, et = null, t60 = null, xAnt = 0, PASSOU = false;
  while (t < 60) {
    var ped = pedAtraso ? (t > 0.05 ? 1 : 0) : 1;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dtQ, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dtQ;
    var x = carro.s.x;
    if (t60 === null && xAnt < 18.288 && x >= 18.288) t60 = t - dtQ + (18.288 - xAnt) / Math.max(1e-9, x - xAnt) * dtQ;
    if (et === null && x >= 402) { et = t - dtQ + (402 - xAnt) / Math.max(1e-9, x - xAnt) * dtQ; break; }
    xAnt = x;
  }
  return { et: et, t60: t60 };
}

console.log('carro     fps   pedal com atraso(0,05 s)   pedal desde t=0');
['corvette', 'corsa16'].forEach(function (id) {
  [3.4, 30, 60, 240].forEach(function (fps) {
    var a = roda(id, fps, true), b = roda(id, fps, false);
    console.log((id + '          ').slice(0, 10) + String(fps).padStart(4) + '   ET ' + a.et.toFixed(3) + '  60ft ' + a.t60.toFixed(3) +
      '     ET ' + b.et.toFixed(3) + '  60ft ' + b.t60.toFixed(3));
  });
  console.log('');
});
