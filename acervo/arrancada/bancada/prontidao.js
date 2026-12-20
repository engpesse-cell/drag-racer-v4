// prontidao.js — PROVA DA PRONTIDAO (largada), com a entrada do jogo.
// O jogo (jogo.js:635-660) larga assim: 2,4 s de arvore com pedal 0,9 e emb 0 (motor
// gripando com a embreagem aberta); no verde, pedal 1 e emb 'auto'. Bancada antiga media
// da lenta, o que conta um giro-up que o jogo nao tem.
//
// Mede, por carro:
//   rpmLar  = giro de largada derivado do pneu (fisica.js, fabrica)
//   60 ft   = 18,288 m — metrica padrao de largada no arranque
//   1/8 mi  = 201,168 m
//   uso     = Fx maxima na 1a / limite de aderencia COM transferencia (1,00 = no pneu)
//   pat     = segundos com a roda patinando (todas as marchas)
//   bog     = segundos com o motor abaixo de 700 rpm andando (morrendo)
//   ET/trap = 402,336 m
//
// Modos:  node bancada/prontidao.js            (arvore gripada — o caso do jogo)
//         node bancada/prontidao.js --parado   (larga da lenta, sem gripar: prova que nao
//                                               trava em impasse)
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
var SEM_GRIP = process.argv.indexOf('--parado') >= 0;

function carrega(arquivo) { var w = {}; new Function('window', fs.readFileSync(arquivo, 'utf8'))(w); return w.Fisica; }
var ANTES = carrega(__dirname + '/fisica_antes.js');
var AGORA = carrega(dir + '/fisica.js');

function roda(Fis, id) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, P = false;
  if (!SEM_GRIP) { while (t < 2.4) { carro.passo(dt, { pedal: 0.9, emb: 0 }); t += dt; } }
  var rpmVerde = carro.s.rpm, x0 = carro.s.x;
  t = 0;
  var t60 = null, t201 = null, et = null, trap = 0, tMov = null;
  var dG = 0, dT = 0, xp = carro.s.x, pat = 0, bog = 0, FxMax = 0, marchas = [], rpmMin1 = 1e9;
  var fgL = cfg.FgLar || (cfg.mu * cfg.massa * 9.81 * cfg.dist_peso / (1 - cfg.mu * cfg.h_cg / cfg.entre_eixos));
  for (var guarda = 0; guarda < 60000; guarda++) {
    var alvo = null;
    // piloto: troca no ponto, MAS so' com a transmissao engatada. Com a embreagem
    // escorregando o rpm do motor nao representa a roda (no Busa o motor senta no corte a
    // 10.900 com o carro a 3 m/s): trocar por rpm ali saia em 2a a 11 km/h e matava a largada.
    var relAgora = cfg.marchas[carro.s.marcha - 1] * cfg.final;
    var engatada = Math.abs(carro.s.wMotor - carro.s.wRoda * relAgora) < 20;
    if (!P && engatada && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; P = true; }
    else if (P && carro.s.emTroca <= 0) P = false;
    carro.passo(dt, { pedal: 1, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s;
    var dx = s.x - xp; xp = s.x;
    var FzEst = cfg.massa * 9.81 * cfg.dist_peso;
    var dz = cfg.h_cg && cfg.entre_eixos ? (cfg.massa * s.ax * cfg.h_cg / cfg.entre_eixos) : 0;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    if (s.patinando) pat += dt;
    if (s.v > 1 && s.rpm < 700) bog += dt;
    if (s.marcha === 1 && s.v > 0.5) { if (Math.abs(s.Fx) > FxMax) FxMax = Math.abs(s.Fx); if (s.rpm < rpmMin1) rpmMin1 = s.rpm; }
    if (s.patinando || Math.abs(s.Fx) >= (cfg.mu * (FzEst + dz)) * 0.985) dG += dx; else dT += dx;
    if (tMov === null && s.v > 0.5) tMov = t;
    if (t60 === null && s.x - x0 >= 18.288) t60 = t;
    if (t201 === null && s.x - x0 >= 201.168) t201 = t;
    if (et === null && s.x - x0 >= 402.336) { et = t; trap = s.v * 3.6; break; }
  }
  return { final: cfg.final, rpmLar: cfg.rpmLar || null, rpmVerde: rpmVerde, tMov: tMov,
           t60: t60, t201: t201, et: et, trap: trap, uso: FxMax / fgL,
           grip: 100 * dG / Math.max(1, dG + dT), pat: pat, bog: bog, rpmMin1: rpmMin1 === 1e9 ? null : rpmMin1,
           marchas: marchas.join('>') };
}
function n(v, d) { return v === null || v === undefined ? ' -- ' : v.toFixed(d === undefined ? 2 : d); }

console.log(SEM_GRIP ? '=== LARGADA SEM GRIPAR NA ARVORE (pede: nao travar em impasse) ==='
                     : '=== LARGADA COM A ARVORE GRIPADA (o caso do jogo) ===');
console.log('carro    versao final rpmLar rpmVerde tMov   60ft   1/8mi    ET   km/h  uso grip%  pat  bog rpmMin1 marchas');
Object.keys(curvas).forEach(function (id) {
  [['antes', ANTES], ['agora', AGORA]].forEach(function (par) {
    var r;
    try { r = roda(par[1], id); } catch (e) { console.log(id, par[0], 'ERRO', e.message); return; }
    console.log((id + '        ').slice(0, 8) + (par[0] + '     ').slice(0, 6) +
      n(r.final) + ' ' + n(r.rpmLar, 0).padStart(6) + ' ' + n(r.rpmVerde, 0).padStart(8) + '  ' + n(r.tMov) + '  ' +
      n(r.t60) + '  ' + n(r.t201) + '  ' + n(r.et) + ' ' + n(r.trap, 0).padStart(4) + '  ' +
      n(r.uso) + ' ' + n(r.grip, 0).padStart(4) + '  ' + n(r.pat) + ' ' + n(r.bog) + ' ' +
      n(r.rpmMin1, 0).padStart(7) + '  ' + r.marchas);
  });
  console.log('');
});
