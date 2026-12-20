// s20c.js — frequência do modo rígido (embreagem/pneu) medida pelo sinal de slip na largada.
var fs = require('fs');
var txt = fs.readFileSync('/var/www/bancada/fisica.js', 'utf8')
  .replace(/var PASSO_FIXO = 0\.002, PASSO_TETO = 500/, 'var PASSO_FIXO = 0.0005, PASSO_TETO = 200000');
global.window = {}; var m = {};
new Function('module', 'exports', 'require', txt)(m, m.exports, require);
var F = global.window.Fisica;
var curvas = JSON.parse(fs.readFileSync('/var/www/bancada/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync('/var/www/bancada/engines.json', 'utf8'));

function pega(id) {
  var c = curvas[id], e = engines.find(function (x) { return x.id === id; }) || { kg: 1300 };
  var carro = F.cria({ curva: c.curva, redline: c.redline, massa: e.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0 });
  carro.reinicia();
  var dt = 0.0005, serie = [], tempos = [], PASSOU = false, t = 0;
  while (t < 1.5) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t > 0.1) { serie.push(carro.s.slip); tempos.push(t); }
  }
  // conta picos locais do slip (variação > 0.05) = semiciclos do modo
  var picos = 0, ultimoVal = serie[0], ultimoPicoT = 0, subindo = true, difs = [];
  for (var i = 1; i < serie.length; i++) {
    if (subindo && serie[i] < serie[i - 1] && Math.abs(serie[i] - ultimoVal) > 0.02) {
      picos++; if (ultimoPicoT) difs.push(tempos[i] - ultimoPicoT); ultimoPicoT = tempos[i]; subindo = false; ultimoVal = serie[i];
    } else if (!subindo && serie[i] > serie[i - 1] && Math.abs(serie[i] - ultimoVal) > 0.02) {
      subindo = true; ultimoVal = serie[i];
    }
  }
  difs.sort(function (a, b) { return a - b; });
  var mediana = difs.length ? difs[Math.floor(difs.length / 2)] : null;
  return { id: id, picos: picos, periodoS: mediana, freqHz: mediana ? 1 / mediana : null,
           passosPorPeriodoNo2ms: mediana ? mediana / 0.002 : null };
}

['corvette', 'ej25', 'corsa16'].forEach(function (id) {
  var r = pega(id);
  console.log(r.id.padEnd(10) + ' picos=' + String(r.picos).padStart(4) +
    '  periodo mediano=' + (r.periodoS ? (r.periodoS * 1000).toFixed(1) + ' ms' : ' -- ') +
    '  f=' + (r.freqHz ? r.freqHz.toFixed(1) + ' Hz' : ' -- ') +
    '  passos de 2 ms por periodo=' + (r.passosPorPeriodoNo2ms ? r.passosPorPeriodoNo2ms.toFixed(2) : ' -- '));
});
