// prova_jogo.js — prova que os numeros medidos na bancada sao os que o JOGO calcula.
// Nao reescreve a regra do jogo: extrai a funcao aplicaCaixa() do proprio jogo.js e roda
// com a caixa de cada carro de carros.json (que e' o que o jogo faz em prepara()).
// Assim: curvas.json (motor) -> fisica.js (final/rpmLar) -> aplicaCaixa do jogo (caixa do
// carro) -> largada com a entrada do jogo (2,4 s de arvore gripando + verde).
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FIS = fs.readFileSync(dir + '/fisica.js', 'utf8');
var JOGO = fs.readFileSync(dir + '/jogo.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
var carros = JSON.parse(fs.readFileSync(dir + '/carros.json', 'utf8')).carros;

// ---- extrai aplicaCaixa() do jogo.js sem copiar a mao
var i = JOGO.indexOf('  function aplicaCaixa(fis, carro) {');
if (i < 0) throw new Error('aplicaCaixa nao encontrada em jogo.js');
var fim = JOGO.indexOf('\n  }\n', i);
var SRC_APLICA = JOGO.slice(i, fim + 4);
if (SRC_APLICA.indexOf('cfg.final = ') < 0 || SRC_APLICA.indexOf('cfg.trocaEm = tr') < 0)
  throw new Error('aplicaCaixa extraida nao parece completa');

var w = {};
new Function('window', FIS)(w);
var Fisica = w.Fisica;
var aplicaCaixa = new Function('Fisica', SRC_APLICA + '\n  return aplicaCaixa;')(Fisica);

function roda(id) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = carros.find(function (x) { return x.id === id; });
  var fis = Fisica.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  fis.reinicia();
  var antes = { final: fis.cfg.final, rel1: fis.cfg.marchas[0] * fis.cfg.final, rpmLar: fis.cfg.rpmLar };
  aplicaCaixa(fis, carro);                       // <- o jogo faz isto em prepara()
  var cfg = fis.cfg;
  var depois = { final: cfg.final, rel1: cfg.marchas[0] * cfg.final, rpmLar: cfg.rpmLar };
  var dt = 0.002, t = 0;
  while (t < 2.4) { fis.passo(dt, { pedal: 0.9, emb: 0 }); t += dt; }   // arvore gripando
  var rpmVerde = fis.s.rpm, x0 = fis.s.x, P = false, t60 = null, et = null, trap = 0, pat = 0;
  t = 0;
  for (var g = 0; g < 90000; g++) {
    var rel = cfg.marchas[fis.s.marcha - 1] * cfg.final;
    var engatada = Math.abs(fis.s.wMotor - fis.s.wRoda * rel) < 20;
    var alvo = null;
    if (!P && engatada && fis.s.emTroca <= 0 && fis.s.rpm > cfg.trocaEm[fis.s.marcha - 1] && fis.s.marcha < cfg.marchas.length) { alvo = fis.s.marcha + 1; P = true; }
    else if (P && fis.s.emTroca <= 0) P = false;
    fis.passo(dt, { pedal: 1, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (fis.s.patinando) pat += dt;
    if (t60 === null && fis.s.x - x0 >= 18.288) t60 = t;
    if (et === null && fis.s.x - x0 >= 402.336) { et = t; trap = fis.s.v * 3.6; break; }
  }
  return { antes: antes, depois: depois, rpmVerde: rpmVerde, t60: t60, et: et, trap: trap, pat: pat, caixa: cfg.marchas.join('>') };
}

console.log('carro    final fisica -> jogo   rel1       rpmLar   rpmVerde  60ft    ET   km/h  pat  caixa do carro');
Object.keys(curvas).forEach(function (id) {
  var r = roda(id);
  console.log((id + '        ').slice(0, 8) +
    r.antes.final.toFixed(2) + ' -> ' + r.depois.final.toFixed(2) + '  ' +
    r.depois.rel1.toFixed(2) + ' (fisica ' + r.antes.rel1.toFixed(2) + ')  ' +
    String(r.depois.rpmLar).padStart(5) + '  ' + String(Math.round(r.rpmVerde)).padStart(8) + '  ' +
    (r.t60 === null ? ' -- ' : r.t60.toFixed(2)) + '  ' +
    (r.et === null ? ' -- ' : r.et.toFixed(2)) + ' ' + r.trap.toFixed(0).padStart(4) + '  ' +
    r.pat.toFixed(2) + '  ' + r.caixa);
});
