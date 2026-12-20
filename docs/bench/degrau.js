// degrau.js — mede o salto de Fx na troca de formula de slip (fisica.js:248-263)
// Replaying identico ao J.roda (lib-jogo): pedal 0 ate 0,05 s, depois 1; emb 'auto'; troca em trocaEm.
// uso: node degrau.js [carro ...]
var J = require('./lib-jogo.js');
var ids = process.argv.slice(2);
if (!ids.length) ids = ['corvette', 'ferrari', 'ej25', 'corsa16'];
var dt = 1 / 60;
for (var k = 0; k < ids.length; k++) {
  var id = ids[k], o = J.cria(id, {}), fis = o.fis, cfg = o.cfg;
  var t = 0, ant = null, res = null, PASSOU = false;
  for (var i = 0; i < 1200 && !res; i++) {
    var ped = t > 0.05 ? 1 : 0;
    fis.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && fis.s.emTroca <= 0 && fis.s.rpm > cfg.trocaEm[fis.s.marcha - 1] &&
        fis.s.marcha < cfg.marchas.length) { alvo = fis.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && fis.s.emTroca <= 0) PASSOU = false;
    fis.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = fis.s;
    if (ant && s.patinando && !ant.patinando && s.marcha === 1 && Math.abs(ant.Fx) > 500) {
      res = { t: +t.toFixed(3), FxAnt: Math.round(ant.Fx), FxDep: Math.round(s.Fx),
              deltaPct: +(100 * (Math.abs(s.Fx) - Math.abs(ant.Fx)) / Math.max(1, Math.abs(ant.Fx))).toFixed(1),
              slipAnt: +ant.slip.toFixed(3), slipDep: +s.slip.toFixed(3) };
    }
    ant = { patinando: s.patinando, Fx: s.Fx, slip: s.slip };
  }
  console.log(id, JSON.stringify(res));
}
