/* pecas/teste_rodas.js — BANCADA DAS 3 FRENTES (carroceria / aro / pneu) SEM NAVEGADOR.
 *
 * Monta aro+pneu por eixo, joga os numeros na fisica de verdade (fisica.js) e mede
 * 0-100 km/h, 402 m e 1/4 de milha. Serve para provar que peca de loja muda numero.
 *
 * uso:
 *   node pecas/teste_rodas.js              -> furação + pneu + aro + caso Porsche + desgaste
 *   node pecas/teste_rodas.js ferrari      -> muda o carro das tabelas
 */
var fs = require('fs');
var path = require('path');
global.window = global.window || {};
require(path.join(__dirname, '..', 'fisica.js'));
var Fisica = global.window.Fisica;
var P = require(path.join(__dirname, 'rodas-catalogo.js'));

var curvas = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curvas.json'), 'utf8'));
var MOTOR = { ferrari: 'ferrari', corvette: 'corvette', bmw: 'bmw', impreza: 'ej25', audi: 'audi' };

/* fabrica de cada carro: aro diant / tras + pneu diant / tras */
var FABRICA = {
  ferrari: { di: { aro: 'ferrari_458_diant', pneu: '235_35_20' }, te: { aro: 'ferrari_458_tras', pneu: '295_35_20' } },
  corvette: { di: { aro: 'corvette_c5_diant', pneu: '245_45_17' }, te: { aro: 'corvette_c5_tras', pneu: '275_40_17' } },
  bmw: { di: { aro: 'bmw_e36', pneu: '225_45_17' }, te: { aro: 'bmw_e36', pneu: '225_45_17' } },
  impreza: { di: { aro: 'subaru_gc8', pneu: '205_50_16' }, te: { aro: 'subaru_gc8', pneu: '205_50_16' } },
  audi: { di: { aro: 'audi_ur', pneu: '205_55_15' }, te: { aro: 'audi_ur', pneu: '205_55_15' } }
};

function mede(idCarro, conjunto, condGlobal) {
  var engId = MOTOR[idCarro] || idCarro;
  var c = curvas[engId];
  if (!c) return { erro: 'sem curva ' + engId };
  var dj = { aro: P.AROS[conjunto.di.aro], pneu: P.PNEUS[conjunto.di.pneu], condicao: conjunto.di.condicao === undefined ? condGlobal : conjunto.di.condicao };
  var tj = { aro: P.AROS[conjunto.te.aro], pneu: P.PNEUS[conjunto.te.pneu], condicao: conjunto.te.condicao === undefined ? condGlobal : conjunto.te.condicao };
  var n = P.numeros(idCarro, { di: dj, te: tj });
  var massa = (c.kg || 1470) + n.deltaMassaKg;
  // ATENCAO, medido em 21/11: neste nucleo `I_roda` age como ANTI-PATINAGEM (I=1 -> 0-100 7,86 s;
  // I=20 -> 5,81 s). Ou seja: roda mais "pesada" aceleraria MAIS. Alimentar massa de roda aqui
  // inverteria a fisica, entao a massa da roda entra por `massa` (delta real) e o I_roda do carro
  // fica como esta. Efeito de roda forjada de verdade e massa NAO SUSPENSA (suspensao), que este
  // nucleo de arrancada nao sente — ver ESTEIRA, frente "3 FRENTES".
  var carro = Fisica.cria({
    curva: c.curva, redline: c.redline, massa: massa, cilindros: c.cyl,
    mu: n.mu, roda: n.raio, nitroHp: 0, nitroKg: 0
  });
  carro.reinicia();
  var dt = 0.002, t = 0, t100 = null, et = null, trap = 0;
  var PASSOU = false;
  while (t < 45) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: 1, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (et === null && carro.s.x >= 402) { et = t; trap = carro.s.v * 3.6; break; }
  }
  return { n: n, massa: massa, t100: t100, et: et, trap: trap };
}

function f(x, d) { return x === null || x === undefined ? '  --  ' : x.toFixed(d === undefined ? 2 : d); }
function carroDe(id) { return FABRICA[id] ? id : 'ferrari'; }
var alvo = carroDe(process.argv[2]);

console.log('=== 1) FURACAO: aro de qual carro entra em qual carro (dado de fabrica) ===');
console.log('aro                       furo/cubo   ET   -> ' + Object.keys(P.CARROS).join(' / '));
Object.keys(P.AROS).forEach(function (idAro) {
  var a = P.AROS[idAro];
  var cols = Object.keys(P.CARROS).map(function (idCarro) {
    // testa nos dois eixos e fica com o melhor estado (dianteiro x traseiro tem ET de referencia proprio)
    var rDi = P.cabeNoCarro(a, idCarro, 0, 'di');
    var rTe = P.cabeNoCarro(a, idCarro, 0, 'te');
    var ordem = { ok: 2, aviso: 1, bloqueado: 0 };
    var melhor = ordem[rDi.estado] >= ordem[rTe.estado] ? rDi : rTe;
    return (idCarro + ':').padEnd(10) + (melhor.estado === 'ok' ? 'OK ' : melhor.estado === 'aviso' ? 'AV ' : 'NA ');
  });
  console.log((idAro + '                       ').slice(0, 25) +
    (a.furos + 'x' + a.pcd + '         ').slice(0, 11) + String(a.cubo).padStart(5) +
    ' ET' + String(a.et).padEnd(3) + cols.join(' | '));
});
console.log('OK = entra limpo · AV = entra mas raspa · NA = nao entra (furo/cubo)');

console.log('\n=== 2) PNEU: dura mais x derrapa menos (' + alvo + ', aro de fabrica, eixo tras) ===');
console.log('pneu                           utqg  mu     vidaKm  custo/km  a60%:mu  0-100  @60%   402m');
['rua_economico', 'esportivo_rua', 'semi_slick', 'pista_r888', 'slick'].forEach(function (idPneu) {
  var p = P.PNEUS[idPneu];
  var conj = function (cond) {
    return { di: { aro: FABRICA[alvo].di.aro, pneu: FABRICA[alvo].di.pneu, condicao: cond },
             te: { aro: FABRICA[alvo].te.aro, pneu: idPneu, condicao: cond } };
  };
  var novo = mede(alvo, conj(1));
  var gasto = mede(alvo, conj(0.6));
  if (novo.erro) { console.log(idPneu, novo.erro); return; }
  console.log((p.nome + '                               ').slice(0, 31) +
    String(p.utqg).padStart(4) + '  ' + f(p.mu) + '  ' + String(p.vidaKm).padStart(6) +
    '  ' + String(P.custoPorKm(p)).padStart(8) + '  ' + f(gasto.n.mu) + '  ' +
    f(novo.t100) + '  ' + f(gasto.t100) + '  ' + f(novo.et));
});

console.log('\n=== 3) ARO: forjado x fundido x ferro (mesmo pneu semi slick, muda massa/inercia) ===');
console.log('aro                                roda   delta   I_roda   0-100   402m');
['ferrari_458_tras', 'forjado_20x105', 'fundido_20x105', 'magnesio_20x11'].forEach(function (idAro) {
  var a = P.AROS[idAro];
  var r = mede(alvo, { di: { aro: FABRICA[alvo].di.aro, pneu: FABRICA[alvo].di.pneu },
                       te: { aro: idAro, pneu: 'semi_slick' } });
  if (r.erro) { console.log(idAro, r.erro); return; }
  console.log((a.nome + '                               ').slice(0, 34) +
    String(r.n.massaRodaKg).padStart(6) + ' kg  ' + String(r.n.deltaMassaKg).padStart(6) + ' kg ' +
    String(r.n.I_roda).padStart(7) + '  ' + f(r.t100) + '  ' + f(r.et));
});

console.log('\n=== 4) O CASO DO DONO: Ferrari 458 com roda de Porsche ===');
var semAd = P.cabeNoCarro(P.AROS.porsche_991_tras, 'ferrari', 0, 'te');
console.log('Porsche 11Jx20 ET57 -> Ferrari :', semAd.estado.toUpperCase(), '|', semAd.motivo);
var comAd = P.cabeNoCarro(P.AROS.porsche_991_tras, 'ferrari', 22, 'te');
console.log('com adaptador 22 mm           :', comAd.estado.toUpperCase(), '|', comAd.motivo, '| ET efetivo', comAd.etEfetivo);
var pn = P.cabeNoAro(P.AROS.porsche_991_tras, P.PNEUS['295_35_20']);
console.log('pneu 295/35R20 no aro 11J     :', pn.ok ? 'entra' : 'NAO entra', '|', pn.motivo);
var pn2 = P.cabeNoAro(P.AROS.porsche_991_tras, P.PNEUS.slick);
console.log('pneu slick 305/30R20 no 11J   :', pn2.ok ? 'entra' : 'NAO entra', '|', pn2.motivo);
var pn3 = P.cabeNoAro(P.AROS.ferrari_458_diant, P.PNEUS['295_35_20']);
console.log('pneu 295 no aro 8,5J dianteiro:', pn3.ok ? 'entra' : 'NAO entra', '|', pn3.motivo);
var rP = mede('ferrari', { di: { aro: 'ferrari_458_diant', pneu: '235_35_20' },
                           te: { aro: 'porsche_991_tras', pneu: '295_35_20' } });
console.log('numero do conjunto (ET nao entra na fisica, entra em raspar): raio',
  rP.n.raio, 'm | massa 4 rodas', rP.n.massaQuatroKg, 'kg | 0-100', f(rP.t100), 's');

console.log('\n=== 5) DESGASTE: quantos km cada pneu aguenta (estilo arrancada 1,6x) ===');
console.log('pneu                           vidaKm  km p/50%  km p/10%  comprar');
['rua_economico', 'esportivo_rua', 'semi_slick', 'pista_r888', 'slick'].forEach(function (idPneu) {
  var p = P.PNEUS[idPneu];
  console.log((p.nome + '                               ').slice(0, 31) +
    String(p.vidaKm).padStart(6) + String(Math.round(p.vidaKm * 0.5 / 1.6)).padStart(10) +
    String(Math.round(p.vidaKm * 0.9 / 1.6)).padStart(10) + String(p.preco).padStart(9));
});
