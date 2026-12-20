// Prova do passo fixo: 12 s REAIS em 60, 20 e 3,4 fps — quantos metros o carro anda.
// Compara o fisica.js ANTES (um passo por quadro, dt do laco cortado em 0,25 s) com o DEPOIS
// (acumulador + passo fixo de 2 ms). Carro: Ferrari 458 (ficha /root/lab-build/carros/ferrari.js).
var fs = require('fs'), path = require('path'), cp = require('child_process');

// copia "antes": mesmo arquivo, mas passo() integra o dt do quadro de uma vez (comportamento antigo)
var src = fs.readFileSync(path.join(__dirname, '..', 'fisica.js'), 'utf8');
// copia "antes": passo() integra o dt do quadro de uma vez (comportamento original)
var antes = src.replace('      acumulado += dt;',
  '      acumulado += dt; if (true) { passoFixo(dt, ent || {}); acumulado = 0; return s; }');
if (antes === src) throw new Error('nao achei o ponto de patch');
fs.writeFileSync(path.join(__dirname, 'fisica_quadro_antes.js'), antes);

var ficha = {
  massa: 1485, dist_peso: 0.42, roda: 0.335, h_cg: 0.42, entre_eixos: 2.65,
  corte: 9000, marchas: [3.08, 2.19, 1.63, 1.29, 1.04, 0.84, 0.69], final: 5.14,
  curva: [[850, 250], [2000, 400], [3000, 470], [4000, 510], [6000, 540], [7500, 520], [8500, 490], [9000, 455]],
  mu: 1.55, cd: 0.33, area: 1.95
};

function carrega(arq) {
  global.window = {};
  delete require.cache[require.resolve(arq)];
  require(arq);
  return global.window.Fisica;
}

function roda(F, fps, segundos) {
  var carro = F.cria({
    curva: ficha.curva, redline: ficha.corte, massa: ficha.massa, cilindros: 8,
    mu: ficha.mu, nitroHp: 0, nitroKg: 0, dist_peso: ficha.dist_peso,
    final: ficha.final, marchas: ficha.marchas, cd: ficha.cd, area: ficha.area,
    h_cg: ficha.h_cg, entre_eixos: ficha.entre_eixos, roda: ficha.roda
  });
  carro.reinicia();
  if (carro.cfg && ficha.marchas && carro.cfg.marchas) carro.cfg.marchas = ficha.marchas.slice();
  carro.cfg.final = ficha.final;
  var nQ = Math.round(fps * segundos), dtQ = 1 / fps, PA = false;
  for (var i = 0; i < nQ; i++) {
    var alvo = null;
    if (!PA && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PA = true; }
    else if (PA && carro.s.emTroca <= 0) PA = false;
    carro.passo(Math.min(0.25, dtQ), { pedal: 1, emb: 'auto', marchaAlvo: alvo });
  }
  return { x: carro.s.x, v: carro.s.v * 3.6, tSim: carro.s.t, rpm: carro.s.rpm };
}

var Fdepois = carrega(path.join(__dirname, '..', 'fisica.js'));
var Fantes = carrega(path.join(__dirname, 'fisica_quadro_antes.js'));

console.log('Ferrari 458 (ficha do jogo) — 12 s de relogio de parede, pedal no fundo\n');
console.log('  fps | ANTES: metros | t sim |  DEPOIS: metros | t sim | km/h');
[60, 20, 10, 3.4].forEach(function (fps) {
  var a = roda(Fantes, fps, 12), d = roda(Fdepois, fps, 12);
  console.log('  %s | %s m | %s s | %s m | %s s | %s',
    String(fps).padStart(4),
    a.x.toFixed(1).padStart(12), a.tSim.toFixed(2).padStart(5),
    d.x.toFixed(1).padStart(13), d.tSim.toFixed(2).padStart(5),
    d.v.toFixed(0).padStart(4));
});
