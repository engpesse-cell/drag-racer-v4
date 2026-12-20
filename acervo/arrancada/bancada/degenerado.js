// degenerado.js — PROVA de que o ET e' quase independente da potencia do motor.
// Causa: c.final = rel1/marchas[0] com rel1 = FgripMax*roda/(picoTq*0.92).
// Motor mais forte recebe diferencial mais longo; a forca na roda nao muda.
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
function carregaFisica(patch) {
  var src = patch ? patch(FONTE) : FONTE; var w = {};
  new Function('window', src)(w); return w.Fisica;
}
// fixa o diferencial num numero (em vez de derivar do pico de torque)
function fixaFinal(v) {
  return function (src) {
    var a = 'c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));';
    if (src.indexOf(a) < 0) throw new Error('fixaFinal: trecho nao encontrado');
    return src.replace(a, 'c.final = ' + v + ';');
  };
}

function roda(Fis, id) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, PASSOU = false;
  while (t < 90) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (et === null && carro.s.x >= 402) { et = t; trap = carro.s.v * 3.6; break; }
  }
  var pw = Fis.potPico(cfg.curva);
  return { et: et, trap: trap, kw: pw.w / 1000, hp: pw.w / 745.7, final: cfg.final,
           rel1: cfg.marchas[0] * cfg.final, massa: m.kg };
}

var ids = ['kohler', 'civic', 'ej25', 'vr6', 'opala', 'shovel', 'busa', 'ej22b'];
var Fauto = carregaFisica(null);
console.log('=== A) como esta hoje: diferencial derivado do pico de torque ===');
console.log('motor      massa  pot(kW)  final  rel1    ET      km/h   Nm na roda / kg (1a)');
ids.forEach(function (id) {
  var r = roda(Fauto, id);
  console.log((id + '          ').slice(0, 9) + String(r.massa).padStart(5) + String(Math.round(r.kw)).padStart(8) +
    r.final.toFixed(2).padStart(7) + r.rel1.toFixed(1).padStart(7) + r.et.toFixed(2).padStart(7) +
    String(Math.round(r.trap)).padStart(7));
});

console.log('\n=== B) diferencial FIXO em 4,00 para todos (mesma caixa, mesma final) ===');
var F4 = carregaFisica(fixaFinal(4.0));
console.log('motor      massa  pot(kW)  final  rel1    ET      km/h');
ids.forEach(function (id) {
  var r = roda(F4, id);
  console.log((id + '          ').slice(0, 9) + String(r.massa).padStart(5) + String(Math.round(r.kw)).padStart(8) +
    r.final.toFixed(2).padStart(7) + r.rel1.toFixed(1).padStart(7) + r.et.toFixed(2).padStart(7) +
    String(Math.round(r.trap)).padStart(7));
});

console.log('\n=== C) varredura de final no EJ25 (mesma curva, mesma dinamica) ===');
[2.8, 3.2, 3.6, 4.0, 4.4, 4.8, 5.2, 5.6, 6.0].forEach(function (f) {
  var r = roda(carregaFisica(fixaFinal(f)), 'ej25');
  console.log('final ' + f.toFixed(1) + '  rel1 ' + r.rel1.toFixed(1) + '   ET ' + r.et.toFixed(3) + '  ' + Math.round(r.trap) + ' km/h');
});
