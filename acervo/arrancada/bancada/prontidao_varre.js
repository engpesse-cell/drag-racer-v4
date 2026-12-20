// prontidao_varre.js — bancada da PRONTIDAO, com a ENTRADA DO JOGO.
// O jogo (jogo.js:635-660) faz assim: 2,4 s de arvore com pedal 0,9 e emb 0 (motor gripando
// com a embreagem aberta), depois verde -> pedal 1 e emb 'auto'. Medir da lenta (como as
// bancadas antigas faziam) conta um giro-up que nao existe no jogo.
//
// Variantes (1 variavel por vez, aplicadas sobre bancada/fisica_antes.js):
//   antes     : fisica.js como estava
//   diff      : diferencial pela aderencia COM transferencia de peso e COM atrito interno
//   diff+lar  : + giro de largada derivado do pneu (menor giro que ja' satura o pneu)
//   tudo      : + embreagem limitada ao que o pneu aceita enquanto escorrega na largada
//   atual     : fisica.js agora no repositorio (o que o jogo vai usar)
//
// Uso: node bancada/prontidao_varre.js [id]
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var ANTES = fs.readFileSync(__dirname + '/fisica_antes.js', 'utf8');
var AGORA = fs.readFileSync(dir + '/fisica.js', 'utf8');

var T_DIFF = "    var FgripMax = c.mu * c.massa * G * c.dist_peso;\n" +
  "    var rel1 = (FgripMax * c.roda) / Math.max(40, pk.tq * 0.92);";
var N_DIFF = "    var atrPk = pk.tq * (0.06 + 0.09 * Math.min(1, pk.rpm / c.redline));\n" +
  "    var FgripMax = c.mu * c.massa * G * c.dist_peso / Math.max(0.2, 1 - c.mu * c.h_cg / c.entre_eixos);\n" +
  "    var rel1 = (0.97 * FgripMax * c.roda) / Math.max(40, (pk.tq - atrPk) * 0.92);";

var T_LAR = "        else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;";
var N_LAR = "        else if (s.rpm > c.rpmLar * 0.95) s.embAlvo = 1;";
var T_LAR_DEF = "    c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));";
var N_LAR_DEF = "    c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));\n" +
  "    var FgLar = FgripMax;\n" +
  "    var relLar = c.marchas[0] * c.final;\n" +
  "    var Tnec = (0.97 * FgLar * c.roda) / Math.max(1, relLar * 0.92);\n" +
  "    c.rpmLar = c.picoTqRpm;\n" +
  "    for (var rl = 1400; rl <= c.redline * 0.95; rl += 50) {\n" +
  "      var atrL = c.picoTq * (0.06 + 0.09 * Math.min(1, rl / c.redline));\n" +
  "      if (interp(c.curva, rl) - atrL >= Tnec) { c.rpmLar = Math.max(1400, rl); break; }\n" +
  "    }\n" +
  "    c.FgLar = FgLar;";


var T_CAP = "      var Fgrip = muPneu(s.slip) * Fz;";
var N_CAP = "      var Fgrip = muPneu(s.slip) * Fz;\n" +
  "      var Fcap = c.mu * Fz;";
var T_CAP2 = "      if (!patinando && Math.abs(Fdem) <= Fgrip) {";
var N_CAP2 = "      if (!patinando && Math.abs(Fdem) <= Fcap) {";

var T_PNEU_A = "      var travada = false, escorregando = false;";
var N_PNEU_A = "      // limite de torque que o PNEU aceita na largada (com transferencia de peso)\n" +
  "      var Ttir = 1e9;\n" +
  "      if (rel > 0 && s.marcha === 1 && s.v < 12) {\n" +
  "        var FzL = c.massa * G * c.dist_peso + ((c.h_cg && c.entre_eixos) ? c.massa * s.ax * c.h_cg / c.entre_eixos : 0);\n" +
  "        FzL = Math.max(0.35 * c.massa * G * c.dist_peso, FzL);\n" +
  "        Ttir = (c.mu * FzL * c.roda) / (rel * 0.92);\n" +
  "      }\n" +
  "      var travada = false, escorregando = false;";
var T_PNEU_B = "        if (Math.abs(Tsinc) <= cap && Math.abs(neto) <= cap) travada = true; else escorregando = true;";
var N_PNEU_B = "        if (Math.abs(Tsinc) <= cap && Math.abs(neto) <= cap && !(Math.abs(neto) > Ttir)) travada = true; else escorregando = true;";
var T_PNEU_C = "        var Tclt2 = escorregando\n" +
  "          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))\n" +
  "          : 0;";
var N_PNEU_C = "        var Tclt2 = escorregando\n" +
  "          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))\n" +
  "          : 0;\n" +
  "        if (Tclt2 > Ttir) Tclt2 = Ttir;\n" +
  "        if (Tclt2 < -Ttir) Tclt2 = -Ttir;";

function troca(src, a, b, nome) {
  if (src.indexOf(a) < 0) throw new Error('trecho nao encontrado: ' + nome);
  return src.replace(a, b);
}
function variante(nome) {
  if (nome === 'atual') return AGORA;
  var s = ANTES;
  if (nome.indexOf('diff') >= 0) s = troca(s, T_DIFF, N_DIFF, 'diff');
  if (nome.indexOf('cap') >= 0) { s = troca(s, T_CAP, N_CAP, 'cap'); s = troca(s, T_CAP2, N_CAP2, 'cap2'); }
  if (nome.indexOf('lar') >= 0) { s = troca(s, T_LAR_DEF, N_LAR_DEF, 'lar-def'); s = troca(s, T_LAR, N_LAR, 'lar'); }
  if (nome.indexOf('pneu') >= 0) { s = troca(s, T_PNEU_A, N_PNEU_A, 'pneu-a'); s = troca(s, T_PNEU_B, N_PNEU_B, 'pneu-b'); s = troca(s, T_PNEU_C, N_PNEU_C, 'pneu-c'); }
  return s;
}
function carrega(nome) { var w = {}; new Function('window', variante(nome))(w); return w.Fisica; }

var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));

function roda(Fis, id) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, P = false;
  // ---- arvore: 2,4 s de motor gripando com a embreagem aberta (igual ao jogo)
  while (t < 2.4) { carro.passo(dt, { pedal: 0.9, emb: 0 }); t += dt; }
  var rpmVerde = carro.s.rpm;
  t = 0;
  var t60 = null, t201 = null, et = null, trap = 0, tMov = null;
  var dG = 0, dT = 0, xp = carro.s.x, tPat = 0, FxMax = 0, marchas = [], x0 = carro.s.x;
  var fgL = cfg.FgLar || (cfg.mu * cfg.massa * 9.81 * cfg.dist_peso / (1 - cfg.mu * cfg.h_cg / cfg.entre_eixos));
  while (t < 120) {
    var alvo = null;
    // pilar: nao troca com o carro parado (com o motor gripado na arvore o rpm ja' passou
    // do ponto de troca e o 'piloto' da bancada saia em 2a). So' troca andando.
    if (!P && carro.s.v > 3 && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; P = true; }
    else if (P && carro.s.emTroca <= 0) P = false;
    carro.passo(dt, { pedal: 1, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s, dx = s.x - xp; xp = s.x;
    var FzEst = cfg.massa * 9.81 * cfg.dist_peso;
    var dz = cfg.h_cg && cfg.entre_eixos ? (cfg.massa * s.ax * cfg.h_cg / cfg.entre_eixos) : 0;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    if (s.marcha === 1) { if (s.patinando) tPat += dt; if (Math.abs(s.Fx) > FxMax) FxMax = Math.abs(s.Fx); }
    if (s.patinando || Math.abs(s.Fx) >= (cfg.mu * (FzEst + dz)) * 0.985) dG += dx; else dT += dx;
    if (tMov === null && s.v > 0.5) tMov = t;
    if (t60 === null && s.x - x0 >= 18.288) t60 = t;
    if (t201 === null && s.x - x0 >= 201.168) t201 = t;
    if (et === null && s.x - x0 >= 402.336) { et = t; trap = s.v * 3.6; break; }
  }
  return { final: cfg.final, rel1: cfg.marchas[0] * cfg.final, rpmLar: cfg.rpmLar || null, rpmVerde: rpmVerde,
           tMov: tMov, t60: t60, t201: t201, et: et, trap: trap,
           uso: FxMax / fgL, grip: 100 * dG / Math.max(1, dG + dT), tPat: tPat, marchas: marchas.join('>') };
}
function n(v, d) { return v === null || v === undefined ? ' -- ' : v.toFixed(d === undefined ? 2 : d); }

var ids = process.argv[2] ? [process.argv[2]] : Object.keys(curvas);
var VAR = ['antes', 'atual'];
console.log('carro    variante        final  rel1 rpmLar rpmVerde tMov   60ft   1/8mi    ET   km/h  uso grip%  tPat  marchas');
ids.forEach(function (id) {
  VAR.forEach(function (v) {
    var r;
    try { r = roda(carrega(v), id); } catch (e) { console.log(id, v, 'ERRO', e.message); return; }
    console.log((id + '        ').slice(0, 8) + (v + '              ').slice(0, 14) +
      n(r.final) + '  ' + n(r.rel1) + ' ' + n(r.rpmLar, 0).padStart(5) + ' ' + n(r.rpmVerde, 0).padStart(6) + '  ' +
      n(r.tMov) + '  ' + n(r.t60) + '  ' + n(r.t201) + '  ' + n(r.et) + ' ' + n(r.trap, 0).padStart(4) + '  ' +
      n(r.uso) + ' ' + n(r.grip, 0).padStart(4) + '  ' + n(r.tPat) + '  ' + r.marchas);
  });
  console.log('');
});
