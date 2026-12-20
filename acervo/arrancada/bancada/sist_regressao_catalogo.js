// bancada/sist_regressao_catalogo.js — TRAVA DO CATÁLOGO: UM CARRO = UM ARQUIVO
// (Designer de Sistemas)
//
// Ordem do dono 16/11/26: a Ferrari 458 e a Corvette Z06 são os dois carros com carro e
// cada um mora no PRÓPRIO arquivo (`carros/<id>.js`), registrado em `carros/index.js`.
// `carros.json` é só a VITRINE: quem aparece na garagem, com qual modelo 3D, qual som e se
// tem carro ou não.
//
// Este portão falha se:
//   · o registro aponta para arquivo que não existe (ou o arquivo tem outro `id`);
//   · falta campo de ficha/física no arquivo do carro (massa, corte, marchas, final, mu, cd,
//     area, roda, dist_peso, h_cg, entre_eixos) ou a curva está torta/vazia;
//   · marchas não decrescem, final <= 0, curva com rpm repetido ou torque negativo;
//   · a vitrine repete id, ou `temCarro` aponta para carro sem arquivo (promessa sem carro);
//   · algum card da vitrine fica sem cilindro (era o defeito de 16/11: tudo "4CIL");
//   · carro com carro não está na vitrine (sumiria da garagem em silêncio);
//   · motor da vitrine não existe no engines.json (som sem arquivo).
//
// Uso: node bancada/sist_regressao_catalogo.js [--verboso]
// Exit: 0 = íntegro · 1 = regressão · 2 = não deu para medir
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var VERBOSO = process.argv.indexOf('--verboso') >= 0;

var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));
var vitrine = dados.vitrine || [];
var engines = JSON.parse(fs.readFileSync(path.join(RAIZ, 'engines.json'), 'utf8'));
var motores = Array.isArray(engines) ? engines : (engines.motores || []);
var porMotor = {};
motores.forEach(function (m) { porMotor[m.id] = m; });

var falhas = [];
function falha(m) { falhas.push(m); }

// ---- 1. arquivos de carro (ESM: `export default {...}`) --------------------
function carregaArquivo(id) {
  var arq = path.join(RAIZ, 'carros', id + '.js');
  if (!fs.existsSync(arq)) return { erro: 'carros/' + id + '.js não existe' };
  var src = fs.readFileSync(arq, 'utf8');
  var corpo = src.replace(/export\s+default/, 'module.exports =');
  try {
    var mod = { exports: {} };
    new Function('module', 'exports', corpo)(mod, mod.exports);
    return { carro: mod.exports, arq: arq };
  } catch (e) { return { erro: 'carros/' + id + '.js não parseia: ' + e.message }; }
}

// registro: ids na ordem + nomes exportados
var regSrc = fs.readFileSync(path.join(RAIZ, 'carros', 'index.js'), 'utf8');
var ordemM = regSrc.match(/export const ORDEM\s*=\s*\[([^\]]*)\]/);
if (!ordemM) { console.error('FALHA: carros/index.js sem `export const ORDEM`'); process.exit(2); }
var ORDEM = ordemM[1].split(',').map(function (s) { return s.trim().replace(/^['"]|['"]$/g, ''); })
  .filter(Boolean);
if (!ORDEM.length) { console.error('FALHA: ORDEM vazia em carros/index.js'); process.exit(2); }

var comCarro = {};
ORDEM.forEach(function (id) {
  var r = carregaArquivo(id);
  if (r.erro) { falha(r.erro); return; }
  var c = r.carro;
  if (!c || typeof c !== 'object') { falha('carros/' + id + '.js sem export default de objeto'); return; }
  if (c.id !== id) falha('carros/' + id + '.js tem id "' + c.id + '" (o nome do arquivo manda)');
  comCarro[id] = c;

  if (!c.nome) falha(id + ': sem nome');
  // DADOS REAIS (ordem 17/11): jogável só com fonte da ficha (fabricante/dyno) no arquivo.
  if (!c.fonte) falha(id + ': sem `fonte` da ficha — não pode ser jogável (número sem fonte)');
  if (!c.ano) falha(id + ': sem ano/geração do modelo');
  ['massa', 'corte', 'final', 'mu', 'cd', 'area', 'roda', 'dist_peso', 'h_cg', 'entre_eixos'].forEach(function (k) {
    if (!(c[k] > 0)) falha(id + ': ' + k + ' inválido (' + c[k] + ')');
  });
  if (!(c.dist_peso > 0 && c.dist_peso <= 1)) falha(id + ': dist_peso fora de (0,1] (' + c.dist_peso + ')');
  if (c.mu < 0.6 || c.mu > 2.2) falha(id + ': mu fora de faixa de pneu (' + c.mu + ')');

  var m = c.marchas || [];
  if (m.length < 4) falha(id + ': ' + m.length + ' marchas (mínimo 4)');
  m.forEach(function (r2, i) {
    if (!(r2 > 0)) falha(id + ': marcha ' + (i + 1) + ' inválida (' + r2 + ')');
    if (i && !(r2 < m[i - 1])) falha(id + ': marchas não decrescem em ' + (i + 1));
  });

  var cv = c.curva || [];
  if (cv.length < 4) falha(id + ': curva com ' + cv.length + ' pontos (mínimo 4)');
  var rpmAnt = -1, pico = 0;
  cv.forEach(function (p, i) {
    if (!Array.isArray(p) || p.length < 2) { falha(id + ': ponto ' + i + ' da curva torto'); return; }
    if (!(p[0] > rpmAnt)) falha(id + ': rpm fora de ordem no ponto ' + i + ' (' + p[0] + ')');
    if (!(p[1] > 0)) falha(id + ': torque inválido no ponto ' + i + ' (' + p[1] + ')');
    rpmAnt = p[0]; pico = Math.max(pico, p[1]);
  });
  if (!(pico > 0)) falha(id + ': curva sem torque');
  if (!(c.corte >= rpmAnt * 0.5)) falha(id + ': corte ' + c.corte + ' sem relação com a curva (último rpm ' + rpmAnt + ')');
});

// ---- 2. vitrine -----------------------------------------------------------
var vistos = {};
var temCarroFlag = [];
vitrine.forEach(function (v) {
  var rot = v.id || '(sem id)';
  if (!v.id) falha('vitrine: entrada sem id');
  if (vistos[v.id]) falha('vitrine: id repetido (' + v.id + ')');
  vistos[v.id] = true;
  if (!v.nome) falha(rot + ': vitrine sem nome');
  if (!(v.cyls > 0)) falha(rot + ': sem cilindro — o card escreveria "4CIL" em tudo (defeito 16/11)');
  if (v.motor && !porMotor[v.motor]) falha(rot + ': motor "' + v.motor + '" fora do engines.json (som sem arquivo)');
  if (v.temCarro) {
    temCarroFlag.push(v.id);
    if (!comCarro[v.id]) falha(rot + ': vitrine diz `temCarro` mas não há carros/' + v.id + '.js (promessa sem carro)');
    if (!v.carro3d) falha(rot + ': tem carro e não diz qual modelo 3D');
  } else {
    if (!(v.kg > 0)) falha(rot + ': vitrine sem peso (o card fica vazio)');
    if (!(v.redline > 0)) falha(rot + ': vitrine sem corte (o card fica vazio)');
  }
});

Object.keys(comCarro).forEach(function (id) {
  if (!vistos[id]) falha(id + ': tem arquivo de carro mas não está na vitrine — sumiria da garagem');
});
if (temCarroFlag.length !== Object.keys(comCarro).length) {
  falha('vitrine marca ' + temCarroFlag.length + ' carro(s) com carro e existem ' +
    Object.keys(comCarro).length + ' arquivo(s) em carros/');
}

// ---- 3. relatório ---------------------------------------------------------
if (VERBOSO) {
  console.log('carro       massa  corte  marchas  final   mu    curva  3D');
  ORDEM.forEach(function (id) {
    var c = comCarro[id];
    if (!c) return;
    console.log((id + '            ').slice(0, 10) + String(c.massa).padStart(6) +
      String(c.corte).padStart(7) + String((c.marchas || []).length).padStart(8) +
      String(c.final).padStart(7) + String(c.mu).padStart(6) +
      String((c.curva || []).length + 'pt').padStart(8) + '  ' +
      ((vitrine.filter(function (v) { return v.id === id; })[0] || {}).carro3d || '-'));
  });
  console.log('\nvitrine: ' + vitrine.length + ' entradas · com carro: ' + temCarroFlag.join(', '));
  console.log('cilindros: ' + vitrine.map(function (v) { return v.id + '=' + v.cyls; }).join(' '));
  console.log('');
}

if (falhas.length) {
  falhas.forEach(function (f) { console.log('FALHA  ' + f); });
  process.exit(1);
}
console.log('OK — um carro = um arquivo: ' + Object.keys(comCarro).length + ' carro(s) em carros/ (' +
  ORDEM.join(', ') + '), vitrine com ' + vitrine.length + ' entradas e ' +
  temCarroFlag.length + ' com carro');
process.exit(0);
