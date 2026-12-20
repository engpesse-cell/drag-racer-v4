// curvas_fix.js — reconstroi a FORMA da curva mantendo o PICO MEDIDO de cada motor.
// Motivo medido: a puxada do dinamometro do sim nao e' reprodutivel (mesmo motor, mesmo
// WOT: pico 390 / 425 / 520 Nm em tres janelas; MAP 480-2271 kPa num aspirado; VE 0.000).
// A assinatura e' sempre a mesma: torque maximo NO CORTE e quase nada na baixa.
// Aqui: forma de aspirado (enche cedo, pico largo no meio, cai pouco no corte) escalada
// para o pico medido daquele motor. Nao inventa potencia: o pico e' o mesmo.
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
function carregaFisica(patch) { var src = patch ? patch(FONTE) : FONTE; var w = {}; new Function('window', src)(w); return w.Fisica; }

// forma normalizada: fracao do pico em funcao da posicao no giro (0 = 1o ponto, 1 = corte)
function forma(picoRpm, rpm, redline) {
  var r0 = 800;
  // posicao do pico, em rpm, dentro da faixa util (entre 25% e 85% da faixa)
  var p = Math.max(r0 + 0.25 * (redline - r0), Math.min(picoRpm, r0 + 0.85 * (redline - r0)));
  if (rpm <= p) {
    var x = Math.max(0, Math.min(1, (rpm - r0) / Math.max(1, p - r0)));
    return 0.52 + 0.48 * Math.sin(x * Math.PI / 2);
  }
  var y = Math.max(0, Math.min(1, (rpm - p) / Math.max(1, redline - p)));
  return 1 - 0.14 * y * y;
}
function corrige(curva, redline) {
  var pk = curva.reduce(function (a, p) { return p[1] > a[1] ? p : a; }, [0, 0]);
  // onde um aspirado de verdade teria o pico: ~65% do corte (ou o pico medido, se menor)
  var picoRpm = Math.min(pk[0], redline * 0.66);
  return curva.map(function (p) {
    var f = forma(picoRpm, p[0], redline);
    var nm = +(pk[1] * f).toFixed(1);
    // 3a coluna e' potencia: recalculada para nao ficar mentindo ao lado do novo torque
    var kw = +(nm * p[0] * Math.PI * 2 / 60 / 1000).toFixed(1);
    return [p[0], nm, kw];
  });
}

function roda(Fis, id, curva) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: curva || c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, PASSOU = false, fm = null;
  while (t < 90) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (fm === null && carro.s.v > 0.5) fm = t;
    if (et === null && carro.s.x >= 402) { et = t; trap = carro.s.v * 3.6; break; }
  }
  return { et: et, trap: trap, fm: fm, pico: Fis.pico(cfg.curva) };
}
var F = carregaFisica(null);
var ids = Object.keys(curvas);
var out = {};
console.log('motor     pico hoje        pico corrigido    ET hoje   ET corrigido  delta   1o mov (hoje->corr)');
ids.forEach(function (id) {
  var c = curvas[id];
  var nova = corrige(c.curva, c.redline);
  out[id] = nova;
  var a = roda(F, id, c.curva), b = roda(F, id, nova);
  var pa = F.pico(c.curva), pb = F.pico(nova);
  console.log((id + '        ').slice(0, 9) +
    (String(pa.tq) + 'Nm@' + pa.rpm).padStart(13) + '  ' + (String(pb.tq) + 'Nm@' + pb.rpm).padStart(15) +
    a.et.toFixed(2).padStart(10) + b.et.toFixed(2).padStart(13) +
    (b.et - a.et).toFixed(2).padStart(8) + '   ' +
    (a.fm === null ? '--' : a.fm.toFixed(2)) + ' -> ' + (b.fm === null ? '--' : b.fm.toFixed(2)));
});
if (process.argv[2] === 'grava') {
  var arquivo = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
  var bk = dir + '/curvas.antes.json';
  if (!fs.existsSync(bk)) fs.writeFileSync(bk, JSON.stringify(arquivo, null, 1));
  Object.keys(out).forEach(function (id) { arquivo[id].curva = out[id]; });
  fs.writeFileSync(dir + '/curvas.json', JSON.stringify(arquivo, null, 1));
  console.log('\ngravado em curvas.json (backup: curvas.antes.json)');
}
