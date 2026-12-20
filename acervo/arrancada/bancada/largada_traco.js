// largada_traco.js — a largada da FISICA com os MESMOS inputs do jogo, em linha de comando.
//
// Reproduz jogo.js: massa/corte/caixa de carros.json, mu 1.20, aplicaCaixa() (que troca as
// marchas de fisica.js pelas do catalogo e reescala o diferencial), arvore de 2,4 s com
// embreagem 0 e gas no fundo (pedal com rampa de 0,12 s), depois no verde embreagem 'auto'.
// Passo 2 ms (PASSO do jogo). Saida: timeline JSON do verde em diante.
//
// Uso: node bancada/largada_traco.js [id] [janela_s]
// LEITURA do cargo de Fisica: nao altera fisica.js nem jogo.js.
var fs = require('fs');
global.window = {};
require('/root/arrancada/fisica.js');
var Fisica = global.window.Fisica;

var id = process.argv[2] || 'civic';
var janela = parseFloat(process.argv[3] || '1.6');
var curvas = JSON.parse(fs.readFileSync('/root/arrancada/curvas.json', 'utf8'));
var catalogo = JSON.parse(fs.readFileSync('/root/arrancada/carros.json', 'utf8')).carros;
var c = curvas[id], car = catalogo.find(function (x) { return x.motor === id || x.id === id; });
if (!c || !car) { console.error('sem curva/carro para ' + id); process.exit(1); }

function aplicaCaixa(fis, carro) {                    // copia exata de jogo.js:219
  var cfg = fis.cfg, base = cfg.marchas.slice(), m = carro.marchas.slice();
  cfg.marchas = m;
  cfg.final = Math.max(2.2, Math.min(9.0, cfg.final * (base[0] / m[0])));
  var tr = [], g, rpm, a, b, melhor;
  for (g = 0; g < m.length - 1; g++) {
    melhor = cfg.redline * 0.95;
    for (rpm = cfg.redline * 0.55; rpm <= cfg.redline; rpm += 100) {
      a = Fisica.interp(cfg.curva, rpm) * m[g];
      b = Fisica.interp(cfg.curva, rpm * m[g + 1] / m[g]) * m[g + 1];
      if (b >= a) { melhor = rpm; break; }
    }
    tr.push(Math.min(cfg.redline * 0.97, Math.max(cfg.redline * 0.6, melhor)));
  }
  tr.push(cfg.redline * 0.97);
  cfg.trocaEm = tr;
}

var carro = Fisica.cria({ curva: c.curva, redline: car.corte, massa: car.kg, cilindros: c.cyl,
                          mu: 1.20, nitroHp: 0, nitroKg: 0, nome: c.nome });
aplicaCaixa(carro, car);
carro.reinicia();

var dt = 0.002, t = 0, ARVORE = 2.4, pedal = 0;
while (t < ARVORE) {                                   // gas no fundo desde a arvore
  pedal = Math.min(1, pedal + dt / 0.12);
  carro.passo(dt, { pedal: pedal, emb: 0 }); t += dt;
}
var rpmNoVerde = Math.round(carro.s.rpm);
var t0 = t, lin = [];
while (t <= t0 + janela) {
  pedal = Math.min(1, pedal + dt / 0.12);
  carro.passo(dt, { pedal: pedal, emb: 'auto', marchaAlvo: null });
  t += dt;
  lin.push({ t: Math.round((t - t0) * 1000), rpm: Math.round(carro.s.rpm), slip: +carro.s.slip.toFixed(4),
             v: +carro.s.v.toFixed(3), pat: carro.s.patinando ? 1 : 0, m: carro.s.marcha });
}
var blocos = [], ini = null;
lin.forEach(function (a, i) {
  if (a.pat && ini === null) ini = a.t;
  if (!a.pat && ini !== null) { blocos.push({ de: ini, ate: lin[i - 1].t, rpm: lin[i - 1].rpm }); ini = null; }
});
if (ini !== null) blocos.push({ de: ini, ate: lin[lin.length - 1].t, rpm: lin[lin.length - 1].rpm });
var pats = lin.filter(function (a) { return a.pat; });
var out = {
  id: id, nome: c.nome, carro: car.id,
  redline: car.corte, cyl: c.cyl, picoTqRpm: Math.round(carro.cfg.picoTqRpm),
  kg: car.kg, marchas: car.marchas, final: +carro.cfg.final.toFixed(3),
  rpm_no_verde: rpmNoVerde,
  patinagem: { amostras: pats.length, rpm_entrada: pats.length ? pats[0].rpm : 0,
               slip_max: Math.max.apply(null, lin.map(function (a) { return a.slip; })),
               duracao_ms: blocos.reduce(function (s, b) { return s + (b.ate - b.de); }, 0), blocos: blocos },
  rpm_max: Math.max.apply(null, lin.map(function (a) { return a.rpm; })),
  v_fim: lin[lin.length - 1].v,
  linha: lin                                                            // 2 ms: o pisca da física dura 2 ms
};
fs.writeFileSync('/root/arrancada/bancada/largada_traco_' + id + '.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ id: out.id, carro: out.carro, redline: out.redline, kg: out.kg,
  final: out.final, rpm_no_verde: out.rpm_no_verde, patinagem: out.patinagem,
  rpm_max: out.rpm_max, v_fim: out.v_fim }, null, 1));
