// traco_din.js — traco da corrida com a dinamica CORRIGIDA (embreagem com atrito,
// troca rapida, largada imediata) para achar o que realmente limita o ET.
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
function carregaFisica(patch) {
  var src = patch ? patch(FONTE) : FONTE; var w = {};
  new Function('window', src)(w); return w.Fisica;
}
var P = {
  emb: function (src) {
    return src.replace("var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))",
                       "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)");
  },
  troca: function (src) { return src.replace('s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);', 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);'); },
  lar: function (src) { return src.replace('else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;', 'else if (s.rpm > 1500) s.embAlvo = 1;'); }
};
var id = process.argv[2] || 'ej25';
var k = +(process.argv[3] || 1);
var c = curvas[id];
var m = engines.find(function (e) { return e.id === id; });
var curva = c.curva.map(function (p) { return [p[0], p[1] * k]; });
var Fis = carregaFisica(function (s) { return P.lar(P.troca(P.emb(s))); });
var carro = Fis.cria({ curva: curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
carro.reinicia();
var cfg = carro.cfg, dt = 0.002, t = 0, PASSOU = false, ult = -1;
var Fgrip = cfg.mu * cfg.massa * 9.81 * cfg.dist_peso;
console.log('motor', c.nome, 'x' + k, '| massa', m.kg, '| Tcap', Math.round(cfg.Tcap), '| final', cfg.final.toFixed(2),
            '| rels', cfg.marchas.map(function (r) { return (r * cfg.final).toFixed(2); }).join('/'),
            '| Fgrip', Math.round(Fgrip));
console.log('t     rpm   v    mar emb  Fx(N)  Fdisp  ax    pat  %grip');
while (t < 25 && carro.s.x < 402) {
  var alvo = null;
  if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
  else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
  carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
  t += dt;
  if (t - ult >= 0.5) {
    ult = t;
    var s = carro.s;
    var rel = cfg.marchas[s.marcha - 1] * cfg.final;
    var T = Fis.interp(cfg.curva, s.rpm);
    var atr = cfg.picoTq * (0.06 + 0.09 * Math.min(1, s.rpm / cfg.redline));
    var Fdisp = Math.max(0, T - atr) * rel * 0.92 / cfg.roda;
    console.log(
      t.toFixed(1).padStart(4) + ' ' + String(Math.round(s.rpm)).padStart(5) + ' ' +
      (s.v * 3.6).toFixed(0).padStart(4) + ' ' + String(s.marcha).padStart(3) + ' ' +
      s.emb.toFixed(2).padStart(4) + ' ' + String(Math.round(s.Fx)).padStart(6) + ' ' +
      String(Math.round(Fdisp)).padStart(6) + ' ' + s.ax.toFixed(2).padStart(5) + ' ' +
      String(Math.round(100 * Math.abs(s.Fx) / Fgrip)).padStart(4) + '% ' + (s.patinando ? 'PAT' : ''));
  }
}
console.log('\nET', t.toFixed(3), 's | x', Math.round(carro.s.x), 'm | v', (carro.s.v * 3.6).toFixed(0), 'km/h');
