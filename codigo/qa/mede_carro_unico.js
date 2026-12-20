// mede 60 ft / 402 m / velocidade na meta do carro unico (22B usa curvas['ej25'])
// uso: node qa/mede_carro_unico.js
var fs = require('fs'), path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'fisica.js'));
var F = global.window.Fisica;

function roda(curva, redline, kg, mu, dist) {
  dist = dist || 402;
  var carro = F.cria({ curva: curva, redline: redline, massa: kg, cilindros: 4,
                       mu: mu || 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var dt = 0.002, t = 0, PA = false, t100 = null, v60 = null;
  while (t < 60) {
    var ped = t > 0.05 ? 1 : 0;
    var alvo = null;
    if (!PA && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PA = true; }
    else if (PA && carro.s.emTroca <= 0) PA = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (v60 === null && carro.s.x >= 18.288) v60 = { t: t, kmh: carro.s.v * 3.6 };
    if (carro.s.x >= dist) {
      return { t60: v60 && v60.t, kmh60: v60 && v60.kmh, et: t, trap: carro.s.v * 3.6,
               t100: t100, rpmFim: carro.s.rpm, maxRpm: carro.s.maxRpm,
               marchas: carro.cfg.marchas.length, final: carro.cfg.final,
               trocaEm: carro.cfg.trocaEm.map(function (v) { return Math.round(v); }) };
    }
  }
  return null;
}

var novo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curvas.json'), 'utf8')).ej25;
var antigo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'curvas.antes-civic164.json'), 'utf8')).ej25;
var KG = 1270;   // carros.json -> ej22b

function linha(rot, r) {
  console.log(rot.padEnd(34) +
    '60ft ' + (r.t60 ? r.t60.toFixed(3) : '--') + ' s (' + (r.kmh60 ? r.kmh60.toFixed(0) : '--') + ' km/h) | ' +
    'ET 402 m ' + r.et.toFixed(3) + ' s | ' + r.trap.toFixed(0) + ' km/h | ' +
    '0-100 ' + (r.t100 ? r.t100.toFixed(2) : '--') + ' s | ' +
    'corte ' + r.trocaEm[r.trocaEm.length - 1] + ' | troca ' + r.trocaEm.join('/'));
}

console.log('carro unico Impreza 22B STi — massa ' + KG + ' kg (carros.json), mu 1,20\n');
linha('ANTES  (aspirada ej25, corte 6500)', roda(antigo.curva, 6500, KG));
linha('DEPOIS (turbo 22B, corte 7000)  *', roda(novo.curva, 7000, KG));
linha('DEPOIS (turbo 22B, corte 6500)   **', roda(novo.curva, 6500, KG));
console.log('\n*  como curvas.json declara hoje (redline 7000)');
console.log('** como o jogo roda hoje: carros.json tem corte 6500 no ej22b');
