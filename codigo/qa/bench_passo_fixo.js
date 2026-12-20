// bench_passo_fixo.js — PORTAO "passo fixo": mede ET 60 pes e distancia em 10 s a 30 e 60 fps.
//
// Espelha o caminho do JOGO (jogo.js: loop -> simula -> fis.passo), sem navegador:
//   fixo   = laco de hoje: acc += dt; while (acc >= 0.002) simula(0.002)   (fisica por tempo)
//   quadro = defeito historico: simula(dt) UMA vez por quadro com o dt do quadro
// Mesma arvore (2,4 s), mesmo pedal (rampa 0,12 s), mesma caixa (o piloto troca no ponto de
// troca da marcha, e NAO troca patinando — roda em falso sobe giro sem o carro andar).
//
// Uso: node qa/bench_passo_fixo.js [ferrari|corvette]
var fs = require('fs'), path = require('path'), vm = require('vm');
var RAIZ = path.join(__dirname, '..');

// O "antes" tem DUAS camadas de passo fixo para desfazer: o laco do jogo (aqui) e o
// acumulador interno do fisica.js. Carrega uma copia do fisica.js sem o acumulador.
function carregaFisica(antes) {
  var src = fs.readFileSync(path.join(RAIZ, 'fisica.js'), 'utf8');
  if (antes) {
    var novo = src.replace('      acumulado += dt;',
      '      acumulado += dt; if (true) { passoFixo(dt, ent || {}); acumulado = 0; return s; }');
    if (novo === src) throw new Error('nao achei o acumulador em fisica.js');
    src = novo;
  }
  var sandbox = { window: {}, console: console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.Fisica;
}
var FIXO = carregaFisica(false), ANTES = carregaFisica(true);

var PASSO_JOGO = 0.002;   // jogo.js: var PASSO = 0.002

function leCarro(id) {
  var src = fs.readFileSync(path.join(RAIZ, 'carros', id + '.js'), 'utf8')
    .replace(/export\s+default\s+/, 'module.exports = ');
  var m = { exports: {} };
  vm.runInNewContext(src, { module: m, exports: m.exports, console: console });
  return m.exports;
}

function roda(def, fps, variante, segundos) {
  var Fisica = variante === 'fixo' ? FIXO : ANTES;
  var fis = Fisica.cria({
    curva: def.curva, redline: def.corte, massa: def.massa, cilindros: 8,
    mu: def.mu, cd: def.cd, area: def.area, roda: def.roda, dist_peso: def.dist_peso,
    h_cg: def.h_cg, entre_eixos: def.entre_eixos, nitroHp: 0, nitroKg: 0, nome: def.nome
  });
  // aplicaCaixa (jogo.js): a ficha do carro manda nas marchas e no diferencial
  fis.cfg.marchas = def.marchas.slice();
  fis.cfg.final = def.final;
  fis.cfg.mu_liso = def.mu_liso || fis.cfg.mu_liso;
  fis.cfg.slip_pico = def.slip_pico || fis.cfg.slip_pico;
  fis.reinicia();

  var dtQ = Math.min(0.25, 1 / fps);   // jogo.js: dt = Math.min(0.25, dt)
  var pedal = 0, teclasGas = 0, acc = 0;
  var estado = 'largada', arvT = 0, tVerde = null, s60 = null, x10 = null, v10 = null;
  var tempoReal = 0, trocas = [], pedidaEm = -1, ultimoX = 0, amostras = [];

  function simula(dt, marchaAlvo) {
    var taxa = teclasGas ? 1 / 0.12 : 1 / 0.22;
    pedal += Math.max(-taxa * dt, Math.min(taxa * dt, (teclasGas ? 1 : 0) - pedal));
    pedal = Math.max(0, Math.min(1, pedal));
    if (estado === 'largada') {
      arvT += dt;
      if (arvT > 2.4) { estado = 'corrida'; tVerde = 0; teclasGas = 1; }   // verde: pe' no fundo
    } else if (estado === 'corrida') tVerde += dt;
    var ent = { pedal: estado === 'largada' ? pedal : pedal, emb: estado === 'largada' ? 0 : 'auto' };
    if (marchaAlvo) ent.marchaAlvo = marchaAlvo;
    fis.passo(dt, ent);
    if (estado === 'corrida') {
      if (s60 === null && fis.s.x >= 18.288) s60 = tVerde;
      if (x10 === null && tVerde >= segundos) { x10 = fis.s.x; v10 = fis.s.v * 3.6; }
    }
  }

  while (x10 === null && tempoReal < segundos + 6) {
    tempoReal += dtQ;
    var pedido = null;
    if (estado === 'corrida') {
      var s = fis.s, troca = fis.cfg.trocaEm;
      if (s.emTroca <= 0 && !s.patinando && s.marcha < troca.length &&
          s.rpm > troca[s.marcha - 1] && (tVerde === null ? 0 : tVerde) > pedidaEm + 0.25) {
        trocas.push([+tVerde.toFixed(3), s.marcha + 1, Math.round(s.rpm)]);
        pedidaEm = tVerde;
        pedido = s.marcha + 1;             // como jogo.js: vale no 1o passo do quadro
      }
    }
    if (variante === 'fixo') {
      acc += dtQ;
      var n = 0;
      while (acc >= PASSO_JOGO && n < 160) { simula(PASSO_JOGO, n === 0 ? pedido : null); acc -= PASSO_JOGO; n++; }
      if (n >= 160) acc = 0;
    } else {
      simula(dtQ, pedido);            // defeito historico: fisica presa ao quadro
    }
    ultimoX = fis.s.x;
    amostras.push([tempoReal, tVerde === null ? 0 : tVerde, fis.s.x]);
  }
  return { fps: fps, et60: s60, x10: x10, v10: v10, trocas: trocas, xFinal: ultimoX, amostras: amostras };
}

var id = process.argv[2] || 'ferrari';
var def = leCarro(id);
var REGIMES = [60, 30, 10, 3.4];
console.log('carro: ' + def.nome + ' (carros/' + id + '.js) · PASSO do jogo = ' + (PASSO_JOGO * 1000) + ' ms\n');
console.log('variante   | fps | ET 60 pes (s) | x em 10 s de corrida (m) | km/h 10 s | trocas (t:marcha:rpm)');
var res = {};
['fixo', 'quadro'].forEach(function (v) {
  REGIMES.forEach(function (fps) {
    var r = roda(def, fps, v, 10);
    res[v + '|' + fps] = r;
    console.log([
      (v === 'fixo' ? 'PASSO FIXO' : 'QUADRO   ').padEnd(10),
      String(fps).padStart(3),
      (r.et60 === null ? '--' : r.et60.toFixed(3)).padStart(13),
      (r.x10 === null ? '--' : r.x10.toFixed(2)).padStart(24),
      (r.v10 === null ? '--' : r.v10.toFixed(0)).padStart(9),
      '  ' + (r.trocas || []).map(function (t) { return t[0] + ':' + t[1] + ':' + t[2]; }).join(' ')
    ].join(' | '));
  });
});
function pct(a, b) { return (a && b) ? 100 * (a - b) / b : null; }
[['fixo', 'PASSO FIXO (jogo de hoje)'], ['quadro', 'FISICA PRESA AO QUADRO (antes)']].forEach(function (p) {
  var a = res[p[0] + '|30'], b = res[p[0] + '|60'];
  if (!a || !b || a.et60 === null || b.et60 === null) { console.log('\n' + p[1] + ': sem numero'); return; }
  console.log('\n' + p[1] + ':');
  console.log('  ET 60 pes   30 fps ' + a.et60.toFixed(3) + ' s · 60 fps ' + b.et60.toFixed(3) +
    ' s · diferenca ' + Math.abs(pct(a.et60, b.et60)).toFixed(2) + '%');
  console.log('  x em 10 s   30 fps ' + a.x10.toFixed(2) + ' m · 60 fps ' + b.x10.toFixed(2) +
    ' m · diferenca ' + Math.abs(pct(a.x10, b.x10)).toFixed(2) + '%');
});

