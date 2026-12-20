// traco.js — roda um carro e imprime o traço de forças. Serve para achar ONDE a
// aceleracao esta sendo perdida (embreagem, aderencia, torque ou marcha).
var fs = require('fs');
global.window = {};
require('./fisica.js');
var F = global.window.Fisica;
var curvas = JSON.parse(fs.readFileSync(__dirname + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(__dirname + '/engines.json', 'utf8'));

var id = process.argv[2] || 'ej25';
var c = curvas[id];
var m = engines.find(function (e) { return e.id === id; });
var carro = F.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
carro.reinicia();
var cfg = carro.cfg;
console.log('carro:', c.nome, '| massa', m.kg, '| pico', Math.round(cfg.picoTq), 'Nm @', cfg.picoTqRpm,
            '| marchas', cfg.marchas.length, '| final', cfg.final.toFixed(2), '| Tcap', Math.round(cfg.Tcap));
console.log('rel 1a:', (cfg.marchas[0] * cfg.final).toFixed(2), '| trocaEm', cfg.trocaEm.map(Math.round).join(','));
console.log('');
console.log('t     rpm   v(kmh) mar emb   slip   Fx(N)   patin  acel   Fgrip');
var dt = 0.002, t = 0, PASSOU = false, ultimo = -1;
while (t < 12 && carro.s.x < 402) {
  var alvo = null;
  if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
  else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
  carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
  t += dt;
  if (t - ultimo >= 0.5) {
    ultimo = t;
    var s = carro.s;
    var Fz = cfg.massa * 9.81 * cfg.dist_peso;
    var rel = cfg.marchas[s.marcha - 1] * cfg.final;
    var cap = cfg.Tcap * s.emb;
    console.log(
      t.toFixed(1).padStart(4) + ' ' +
      String(Math.round(s.rpm)).padStart(5) + ' ' +
      (s.v * 3.6).toFixed(0).padStart(6) + ' ' +
      String(s.marcha).padStart(3) + ' ' +
      s.emb.toFixed(2).padStart(4) + ' ' +
      s.slip.toFixed(3).padStart(6) + ' ' +
      String(Math.round(s.Fx)).padStart(7) + ' ' +
      (s.patinando ? ' SIM ' : ' nao ') + ' ' +
      s.ax.toFixed(2).padStart(6) + ' ' +
      String(Math.round(cfg.mu * Fz)).padStart(6) + ' (cap ' + Math.round(cap) + ' Nm, rel ' + rel.toFixed(1) + ')'
    );
  }
}
