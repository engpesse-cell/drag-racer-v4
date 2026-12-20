// bancada/sist_auditoria_dados.js — AUDITORIA "DADOS REAIS" (Designer de Sistemas)
//
// Ordem do dono 17/11 (conhecimento/11-DADOS-REAIS.md): fabricante real, modelo real,
// especificação real e preço real — com FONTE. Este script não opina: ele lê os arquivos e
// classifica cada linha em REAL / FALTA FONTE / INVENTADO (carro) e REAL / GENÉRICA /
// PREÇO INVENTADO (peça), imprimindo a contagem.
//
// Critério (do documento):
//   REAL         = fabricante + modelo reais E o arquivo guarda `fonte` (manual/ficha/dyno)
//   FALTA FONTE  = fabricante + modelo reais, sem `fonte` no arquivo
//   INVENTADO    = veículo/marca fictícia (nome genérico ou chassi que não existe)
//
// Uso: node bancada/sist_auditoria_dados.js
// Exit: 0 sempre (é auditoria, não portão)
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');

var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));
var vitrine = dados.vitrine || [];

// veículos que NÃO existem como produto de fabricante (motor pode ser real)
var INVENTADOS = {
  kohler: 'motor Kohler CH750 é real, mas "Kart Kohler" não é veículo de fabricante (chassi fictício)',
  radial5: 'nome genérico: não há fabricante/modelo de "avião radial 5"',
  radial9: 'nome genérico: não há fabricante/modelo de "avião radial 9"'
};
var FORA_CATEGORIA = {
  merlin: 'P-51 Mustang (Merlin V12) é aeronave real — fora do escopo de arrancada de carro/moto'
};

function fonteDe(id) {
  var arq = path.join(RAIZ, 'carros', id + '.js');
  if (!fs.existsSync(arq)) return null;
  var src = fs.readFileSync(arq, 'utf8');
  var m = src.match(/fonte\s*:\s*(['"`])([\s\S]*?)\1/);
  return m ? m[2] : null;
}

var cont = { real: 0, falta: 0, inventado: 0, fora: 0 };
console.log('CATÁLOGO — ' + vitrine.length + ' registros (carros.json vitrine)\n');
console.log('id         nome                          temCarro  classificação   motivo');
console.log('---------  ----------------------------  --------  --------------  ------');
vitrine.forEach(function (v) {
  var fonte = fonteDe(v.id);
  var classe, motivo;
  if (INVENTADOS[v.id]) { classe = 'INVENTADO'; motivo = INVENTADOS[v.id]; cont.inventado++; }
  else if (FORA_CATEGORIA[v.id]) { classe = 'FORA CATEG.'; motivo = FORA_CATEGORIA[v.id]; cont.fora++; }
  else if (fonte) { classe = 'REAL'; motivo = fonte.slice(0, 60); cont.real++; }
  else { classe = 'FALTA FONTE'; motivo = 'modelo real, arquivo sem campo `fonte`'; cont.falta++; }
  console.log((v.id + '          ').slice(0, 10) + (v.nome + '                            ').slice(0, 29) +
    (v.temCarro ? '  sim     ' : '  não     ') + ' ' + (classe + '              ').slice(0, 15) + motivo);
});

console.log('\nRESUMO CATÁLOGO: ' + cont.real + ' REAL · ' + cont.falta + ' FALTA FONTE · ' +
  cont.inventado + ' INVENTADO · ' + cont.fora + ' fora de categoria = ' + vitrine.length + ' registros');

// ---------------------------------------------------------------- loja
var catSrc = fs.readFileSync(path.join(RAIZ, 'pecas', 'catalogos.js'), 'utf8')
  .replace(/export\s+const/, 'const').replace(/export\s+default\s+\w+;?/, '');
var CATALOGOS = null;
try { new Function(catSrc + '\nreturn CATALOGOS;')().constructor; CATALOGOS = (new Function(catSrc + '\nreturn CATALOGOS;'))(); }
catch (e) { console.error('não consegui ler pecas/catalogos.js: ' + e.message); process.exit(0); }

// marcas reais de peça (fabricante de motorsport) — se o nome da peça não cita marca
// nem modelo de catálogo, a peça é genérica
var MARCAS = ['Garrett', 'BorgWarner', 'Holley', 'Edelbrock', 'Mishimoto', 'Brembo', 'Tilton',
  'Exedy', 'ACT', 'ARP', 'K&N', 'AEM', 'TiAL', 'Turbosmart', 'Wilwood', 'Strange', 'Moser',
  'Tremec', 'TR-6060', 'Michelin', 'Pirelli', 'GM', 'Ferrari', 'Dana', 'Eaton', 'McLeod',
  'Comp Cams', 'Lunati', 'Callies', 'Manley', 'JE', 'Mahle', 'Bosch', 'Injector Dynamics'];
var pc = { real: 0, generica: 0, precoFonte: 0, total: 0 };
console.log('\nLOJA — peças de pecas/catalogos.js\n');
console.log('slot          peça                      preço      classificação   problema');
console.log('------------  ------------------------  ---------  --------------  --------');
Object.keys(CATALOGOS).forEach(function (slot) {
  Object.keys(CATALOGOS[slot]).forEach(function (id) {
    var p = CATALOGOS[slot][id];
    pc.total++;
    var nome = p.nome || id;
    var marca = MARCAS.filter(function (m) { return new RegExp(m, 'i').test(nome) || new RegExp(m, 'i').test(id); });
    var problemas = [];
    if (!marca.length) problemas.push('sem marca de fabricante');
    if (!p.espec) problemas.push('sem especificação (medida/vazão/kg)');
    if (!p.fonte) problemas.push('sem fonte do preço');
    var classe = problemas.length === 0 ? 'REAL' : (marca.length ? 'FALTA SPEC' : 'GENÉRICA');
    if (classe === 'REAL') pc.real++; else pc.generica++;
    if (p.fonte) pc.precoFonte++;
    console.log((slot + '            ').slice(0, 13) + (nome + '                        ').slice(0, 25) +
      String(p.preco === undefined ? '?' : p.preco).padStart(9) + '  ' +
      (classe + '              ').slice(0, 15) + problemas.join(', '));
  });
});
console.log('\nRESUMO LOJA: ' + pc.total + ' peças · ' + pc.real + ' REAL (marca+spec+fonte) · ' +
  pc.generica + ' GENÉRICA/sem spec · preço com fonte: ' + pc.precoFonte + '/' + pc.total);
process.exit(0);
