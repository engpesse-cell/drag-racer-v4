// bancada/sist_regressao_save.js — TRAVA DO SAVE (Designer de Sistemas)
// O contrato do save está em conhecimento/03-SISTEMAS-CARROS.md: chave versionada, save
// torto é ignorado (nunca lido meio-torto), carro salvo que não foi comprado é descartado,
// carro de preço 0 entra sempre, números negativos viram 0.
//
// Como o teste não é uma cópia: extrai `carregaSave()` e `gravaSave()` do próprio jogo.js,
// injeta um localStorage falso e roda as regras reais contra carros.json real.
//
// Uso: node bancada/sist_regressao_save.js [--verboso]
// Exit: 0 = contrato respeitado · 1 = regressão · 2 = não deu para medir
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var VERBOSO = process.argv.indexOf('--verboso') >= 0;

var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));
var CARROS = (dados.carros || []).slice().sort(function (a, b) { return (a.ordem || 99) - (b.ordem || 99); });
var CHAVE = dados.save || 'arrancada.save.v2';
// ESCOPO 16/11/26 (1 carro): grátis = carro JOGÁVEL que é `inicial` ou sem preço.
var GRATIS = CARROS.filter(function (c) {
  return c.jogavel !== false && (c.inicial === true || !c.preco);
}).map(function (c) { return c.id; });
var PORID = {};
CARROS.forEach(function (c) { PORID[c.id] = c; });

function extrai(nomeFuncao) {
  var src = fs.readFileSync(process.env.SIST_JOGO || path.join(RAIZ, 'jogo.js'), 'utf8');
  var ini = src.indexOf('function ' + nomeFuncao + '(');
  if (ini < 0) return null;
  var abre = src.indexOf('{', src.indexOf(')', ini));
  if (abre < 0) return null;
  var nivel = 0;
  for (var i = abre; i < src.length; i++) {
    var ch = src[i];
    if (ch === '{') nivel++;
    else if (ch === '}') { nivel--; if (nivel === 0) return src.slice(ini, i + 1); }
  }
  return null;
}
var txtCarrega = extrai('carregaSave'), txtGrava = extrai('gravaSave');
var txtTemCarro = extrai('temCarro'), txtCompra = extrai('compra');
if (!txtCarrega || !txtGrava) { console.error('FALHA: carregaSave/gravaSave não achados em jogo.js'); process.exit(2); }
if (!txtTemCarro || !txtCompra) { console.error('FALHA: temCarro/compra não achados em jogo.js (trava da garagem sem fonte)'); process.exit(2); }

// sandbox: o jogo de verdade, com localStorage falso
function novoJogo(localStorageFalso) {
  var save = { v: 2, cr: 0, carro: null, tem: [], vitorias: 0, corridas: 0, recorde: {}, ts: 0 };
  var janela = {};
  var fabrica = new Function('save', 'localStorage', 'CARROS', 'CHAVE_SAVE', 'window', 'porId',
    txtGrava + '\n' + txtCarrega + '\n' + txtTemCarro + '\n' + txtCompra + '\n' +
    'return { save: save, carregaSave: carregaSave, temCarro: temCarro, compra: compra };');
  var api = fabrica(save, localStorageFalso, CARROS, CHAVE, janela, PORID);
  api._ls = localStorageFalso;
  return api;
}
function ls(conteudo) {
  var est = {};
  if (conteudo !== undefined) est[CHAVE] = conteudo;
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(est, k) ? est[k] : null; },
    setItem: function (k, v) { est[k] = String(v); },
    _est: est
  };
}

var falhas = [];
function caso(nome, fn) {
  var r;
  try { r = fn(); } catch (e) { falhas.push(nome + ' → explodiu: ' + e.message); return; }
  if (r !== true) falhas.push(nome + ' → ' + r);
  else if (VERBOSO) console.log('ok  ' + nome);
}

// 1. sem nada salvo: começa zerado e ganha os carros grátis
caso('save vazio → zera e ganha os grátis', function () {
  var j = novoJogo(ls());
  j.carregaSave();
  if (j.save.cr !== 0) return 'cr=' + j.save.cr + ' (esperado 0)';
  GRATIS.forEach(function (id) { if (j.save.tem.indexOf(id) < 0) return 'faltou grátis ' + id; });
  if (!j.save.carro) return 'sem carro escolhido';
  return true;
});

// 2. lixo no localStorage: ignora, não lê torto, não explode
//    (o carro inicial pode entrar — o que NÃO pode entrar é qualquer outro)
['{nao é json', '"texto"', '[1,2,3]', 'null', '{"v":1,"cr":99999,"tem":["ej22b"]}'].forEach(function (sujo) {
  caso('lixo/versão antiga ' + sujo.slice(0, 18) + ' → ignora', function () {
    var j = novoJogo(ls(sujo));
    j.carregaSave();
    if (j.save.cr !== 0) return 'aceitou carteira de save inválido: cr=' + j.save.cr;
    var fora = j.save.tem.filter(function (id) { return GRATIS.indexOf(id) < 0; });
    if (fora.length) return 'aceitou carro de save inválido: ' + fora.join(', ');
    return true;
  });
});

// 3. carro salvo que não foi comprado é descartado (o bug do save "ganho de graça")
//    ESCOPO 1 carro: o carro de vitrine nunca é selecionável; cai para o jogável inicial.
caso('carro salvo fora de tem → descartado', function () {
  var travado = CARROS.filter(function (c) { return c.jogavel === false; })[0];
  var j = novoJogo(ls(JSON.stringify({ v: 2, cr: 0, carro: travado.id, tem: [], recorde: {} })));
  j.carregaSave();
  if (j.save.carro === travado.id) return 'manteve carro não comprado (' + travado.id + ')';
  if (j.save.carro !== GRATIS[0]) return 'carro caiu para ' + j.save.carro + ' em vez do inicial ' + GRATIS[0];
  return true;
});

// 4. números negativos e lixo numérico viram 0
caso('cr/vitorias/corridas negativos → 0', function () {
  var j = novoJogo(ls(JSON.stringify({ v: 2, cr: -500, vitorias: -3, corridas: -9, carro: null, tem: [], recorde: null })));
  j.carregaSave();
  if (j.save.cr !== 0) return 'cr=' + j.save.cr;
  if (j.save.vitorias !== 0) return 'vitorias=' + j.save.vitorias;
  if (j.save.corridas !== 0) return 'corridas=' + j.save.corridas;
  if (typeof j.save.recorde !== 'object') return 'recorde não virou objeto';
  return true;
});

// 5. o carro inicial (grátis) entra sempre — e o carro escolhido não pode ser um de vitrine
caso('grátis entra sempre em tem', function () {
  var so = CARROS.filter(function (c) { return c.preco > 0; }).map(function (c) { return c.id; });
  var j = novoJogo(ls(JSON.stringify({ v: 2, cr: 0, carro: so[0], tem: so, recorde: {} })));
  j.carregaSave();
  GRATIS.forEach(function (id) { if (j.save.tem.indexOf(id) < 0) falhas.push('faltou grátis ' + id); });
  if (j.save.carro === so[0]) return 'manteve selecionado um carro de vitrine (' + so[0] + ')';
  if (GRATIS.indexOf(j.save.carro) < 0) return 'carro selecionado ' + j.save.carro + ' não é o jogável inicial';
  return true;
});

// 6. o que ele grava, ele lê de volta (ida e volta sem perda)
caso('grava → lê → mesmo estado', function () {
  var j = novoJogo(ls());
  j.save.cr = 12345; j.save.carro = 'civic'; j.save.tem = ['kohler', 'civic'];
  j.carregaSave();                      // grava com o estado atual
  var bruto = j._ls._est[CHAVE];
  if (!bruto) return 'nada foi gravado';
  var lido = JSON.parse(bruto);
  if (lido.cr !== 12345) return 'gravou cr=' + lido.cr + ' em vez de 12345';
  var j2 = novoJogo(ls(bruto));
  j2.carregaSave();
  if (j2.save.cr !== 12345) return 'carteira perdida na ida e volta: ' + j2.save.cr;
  if (j2.save.tem.indexOf('civic') < 0) return 'carro comprado perdido na ida e volta';
  return true;
});

// 7. ESCOPO 1 CARRO: carro de vitrine que um save antigo lista em `tem` continua TRAVADO
//    (não corre, não se compra), mas o registro da compra não é apagado.
caso('carro de vitrine no save antigo continua travado', function () {
  var vit = CARROS.filter(function (c) { return c.jogavel === false; }).map(function (c) { return c.id; });
  if (!vit.length) return 'nenhum carro de vitrine em carros.json para testar';
  var j = novoJogo(ls(JSON.stringify({ v: 2, cr: 50000, carro: vit[0], tem: vit, recorde: {} })));
  j.carregaSave();
  if (j.save.tem.indexOf(vit[0]) < 0) return 'apagou o registro da compra antiga (' + vit[0] + ')';
  if (j.temCarro(vit[0])) return 'deixou CORRER com carro de vitrine (' + vit[0] + ')';
  if (j.save.carro === vit[0]) return 'deixou carro de vitrine selecionado';
  var r = j.compra(vit[1] || vit[0]);
  if (r !== false) return 'compra() liberou carro de vitrine (' + (vit[1] || vit[0]) + ' com 50.000 Cr)';
  if (!j.temCarro(GRATIS[0])) return 'o carro jogável ' + GRATIS[0] + ' não está jogável';
  return true;
});

if (falhas.length) {
  falhas.forEach(function (f) { console.log('FALHA  ' + f); });
  process.exit(1);
}
console.log('OK — contrato do save respeitado em 6 grupos de caso (' + CHAVE + ', ' + CARROS.length + ' carros)');
process.exit(0);
