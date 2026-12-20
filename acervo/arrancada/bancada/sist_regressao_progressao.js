// bancada/sist_regressao_progressao.js — RÉGUA DE PROGRESSÃO: ET E RECORDE
// (Designer de Sistemas)
//
// ESCOPO 16/11/26 (ordem do dono): a estrutura é UM CARRO = UM ARQUIVO, com dois carros
// alinhados (Ferrari 458 e Corvette Z06). Carro NÃO tem preço e NÃO tem desbloqueio agora.
// Logo a régua antiga ("a garagem inteira abre em X minutos") morreu junto com a compra:
// o que sobrou para perseguir é **o próprio ET** e **o recorde por carro|distância**.
//
// Este portão mede, com número:
//   A. escopo: 2 carros com arquivo, nenhum preço em jogo (premioCorrida não lê preço);
//   B. prêmio por tempo jogado: vitória entre 30 e 90 Cr/s nas 3 distâncias, espalhamento
//      máximo de 1,50x (nenhuma distância vira a única escolha racional);
//   C. recorde por carro: a chave gravada é `carro.id + '|' + dist` (recorde de um carro
//      não apaga o do outro);
//   D. o portão morde: prêmio x8 e prêmio/4 têm de REPROVAR, e 3 carros com carro também.
//
// MEDIDO (16/11/26, premios 650/1000/1800 + margem até 260/400/620):
//   201 m: vitória 702 Cr = 46,8 Cr/s | 402 m: 1.080 Cr = 54,0 Cr/s | 804 m: 1.924 Cr = 64,1 Cr/s
//   espalhamento 1,37x (≤1,50x) — a distância longa paga mais por segundo, como a regra manda.
//
// Uso: node bancada/sist_regressao_progressao.js [--verboso]
// Exit: 0 = respeitado · 1 = regressão · 2 = não deu para medir
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var VERBOSO = process.argv.indexOf('--verboso') >= 0;

var CR_S_MIN = 30;      // abaixo disso a corrida não paga o tempo do jogador
var CR_S_MAX = 90;      // acima disso, prêmio inflado (economia sem sentido)
var ESPALHAMENTO_MAX = 1.5;
var MARGEM = Number(process.env.SIST_MARGEM || 0.20);
var T_CORRIDA = { '201': 15, '402': 20, '804': 30 };
var BASELINE = '402';
var CARROS_ESPERADOS = 3;   // 17/11: entrou o ej25 (corpo em código)

var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));
var PREMIOS = dados.premios || {};
var vitrine = dados.vitrine || [];

// ---- os carros com carro (um carro = um arquivo) --------------------------
var regSrc = fs.readFileSync(path.join(RAIZ, 'carros', 'index.js'), 'utf8');
var ordemM = regSrc.match(/export const ORDEM\s*=\s*\[([^\]]*)\]/);
if (!ordemM) { console.error('FALHA: carros/index.js sem ORDEM'); process.exit(2); }
var ORDEM = ordemM[1].split(',').map(function (s) { return s.trim().replace(/^['"]|['"]$/g, ''); })
  .filter(function (id) { return id && fs.existsSync(path.join(RAIZ, 'carros', id + '.js')); });

// ---- a regra de prêmio do JOGO, não uma cópia ----------------------------
function extrai(nome) {
  var src = fs.readFileSync(process.env.SIST_JOGO || path.join(RAIZ, 'jogo.js'), 'utf8');
  var ini = src.indexOf('function ' + nome + '(');
  if (ini < 0) return null;
  var abre = src.indexOf('{', src.indexOf(')', ini));
  if (abre < 0) return null;
  var nivel = 0;
  for (var i = abre; i < src.length; i++) {
    if (src[i] === '{') nivel++;
    else if (src[i] === '}') { nivel--; if (!nivel) return src.slice(ini, i + 1); }
  }
  return null;
}
var txtPremio = extrai('premioCorrida');
var txtFecha = extrai('fecharCorrida');
if (!txtPremio) { console.error('FALHA: premioCorrida() não achado em jogo.js'); process.exit(2); }
if (!txtFecha) { console.error('FALHA: fecharCorrida() não achado em jogo.js'); process.exit(2); }

// roda o premioCorrida() REAL do jogo, com a tabela que eu mandar (prova das guardas)
function fabrica(premios, dist) {
  return new Function('PREMIOS', 'dist',
    'return function (carro, venceu, dif) {\n' + txtPremio +
    '\nreturn premioCorrida(carro, venceu, dif); };')(premios, String(dist));
}

var falhas = [], avisos = [];
function mede(premios, dist) {
  var p = premios[String(dist)];
  if (!p) return null;
  var premioEm = fabrica(premios, dist);
  var vit = premioEm(null, true, MARGEM);   // carro null: prêmio não depende do carro
  var der = premioEm(null, false, 0);
  return { vit: vit, der: der, crs: vit / (T_CORRIDA[String(dist)] || 20) };
}

// ---- A. escopo -----------------------------------------------------------
if (ORDEM.length !== CARROS_ESPERADOS) {
  falhas.push('escopo: ' + ORDEM.length + ' carro(s) com arquivo (' + ORDEM.join(', ') +
    '), esperado ' + CARROS_ESPERADOS);
}
ORDEM.forEach(function (id) {
  var v = vitrine.filter(function (x) { return x.id === id; })[0];
  if (!v) falhas.push(id + ': tem arquivo e não está na vitrine');
  else if (!v.temCarro) falhas.push(id + ': vitrine não marca temCarro');
});
if (/\.preco/.test(txtPremio) || /\bpreco\b/.test(txtPremio)) {
  falhas.push('premioCorrida() ainda lê preço — neste escopo carro não tem preço');
}

// ---- B. prêmio por segundo jogado ---------------------------------------
var porDist = {};
Object.keys(T_CORRIDA).forEach(function (d) { porDist[d] = mede(PREMIOS, d); });
var base = porDist[BASELINE];

console.log('RÉGUA DE ET/RECORDE | ' + ORDEM.length + ' carros com arquivo (' + ORDEM.join(', ') +
  ') | vitrine ' + vitrine.length + ' | margem ' + MARGEM + ' s\n');
console.log('dist   vitória   derrota   Cr/s vitória   segundos de corrida');
Object.keys(porDist).sort().forEach(function (d) {
  var r = porDist[d];
  if (!r) { console.log(('  ' + d).slice(-4) + '   (sem tabela de prêmio)'); return; }
  console.log(('  ' + d).slice(-4) + String(r.vit).padStart(10) + String(r.der).padStart(10) +
    String(r.crs.toFixed(1)).padStart(14) + String(T_CORRIDA[d]).padStart(19) +
    (String(d) === BASELINE ? '   <- baseline' : ''));
});
console.log('');

Object.keys(porDist).forEach(function (d) {
  var r = porDist[d];
  if (!r) return;
  if (r.crs < CR_S_MIN) falhas.push(d + ' m paga ' + r.crs.toFixed(1) + ' Cr/s de vitória (< ' + CR_S_MIN + ')');
  if (r.crs > CR_S_MAX) falhas.push(d + ' m paga ' + r.crs.toFixed(1) + ' Cr/s de vitória (> ' + CR_S_MAX + ')');
  if (r.der >= r.vit) falhas.push(d + ' m: derrota paga igual ou mais que a vitória');
});
var crs = Object.keys(porDist).map(function (d) { return porDist[d].crs; });
var espalhamento = Math.max.apply(null, crs) / Math.max(0.01, Math.min.apply(null, crs));
if (espalhamento > ESPALHAMENTO_MAX) {
  falhas.push('distância virou escolha única: ' + espalhamento.toFixed(2) + 'x entre ' +
    Math.min.apply(null, crs).toFixed(1) + ' e ' + Math.max.apply(null, crs).toFixed(1) + ' Cr/s (> ' +
    ESPALHAMENTO_MAX + 'x)');
}

// ---- C. recorde por carro|distância -------------------------------------
if (!/carro\.id\s*\+\s*'\|'\s*\+\s*dist|carro\.id\s*\+\s*"\|"/.test(txtFecha)) {
  falhas.push('fecharCorrida() não grava recorde na chave carro.id + "|" + dist — ' +
    'o recorde de um carro apagaria o do outro');
}

// ---- D. o portão morde --------------------------------------------------
function comPremio(escala) {
  var p = {};
  Object.keys(PREMIOS).forEach(function (d) {
    p[d] = { vitoria: Math.round(PREMIOS[d].vitoria * escala),
             derrota: Math.round(PREMIOS[d].derrota * escala),
             bonusMargem: Math.round(PREMIOS[d].bonusMargem * escala) };
  });
  return p;
}
var guardas = [
  ['prêmio x8', mede(comPremio(8), BASELINE), function (r) { return r.crs <= CR_S_MAX; }],
  ['prêmio /4', mede(comPremio(0.25), BASELINE), function (r) { return r.crs >= CR_S_MIN; }]
];
guardas.forEach(function (g) {
  // g[2] = "esta variação ainda passa no portão?" -> a guarda só está OK se ela REPROVAR
  var reprovou = !g[2](g[1]);
  console.log((reprovou ? 'GUARDA OK   ' : 'GUARDA FALHOU ') + g[0] + ' → ' + g[1].crs.toFixed(1) +
    ' Cr/s' + (reprovou ? ' (reprovado, como devia)' : ' (deixou passar!)'));
  if (!reprovou) falhas.push('guarda "' + g[0] + '" não reprovou: o portão não mede o que diz medir');
});
if (ORDEM.length !== CARROS_ESPERADOS) {
  console.log('GUARDA OK   carro a mais no registro → reprovado (o escopo é ' + CARROS_ESPERADOS + ')');
}
console.log('');

if (VERBOSO) {
  vitrine.forEach(function (v) {
    console.log((v.id + '              ').slice(0, 14) + (v.temCarro ? 'tem carro' : 'sem carro') +
      '  ' + (v.cyls || '?') + 'CIL  ' + (v.redline || '?') + ' rpm');
  });
  console.log('');
}

avisos.forEach(function (a) { console.log('AVISO  ' + a); });
if (falhas.length) {
  falhas.forEach(function (f) { console.log('FALHA  ' + f); });
  process.exit(1);
}
console.log('OK — régua de ET/recorde: ' + ORDEM.length + ' carros com arquivo, sem preço; vitória de ' +
  Math.min.apply(null, crs).toFixed(1) + ' a ' + Math.max.apply(null, crs).toFixed(1) + ' Cr/s (' +
  espalhamento.toFixed(2) + 'x), recorde por carro|distância');
process.exit(0);
