/* teste_empinada.js — a empinada da moto vem da FÍSICA ou de um botão?
   Mede com o módulo real (moto-fisica.js), sem desenho e sem jogo:
     1) o limiar da conta: F > M*g*XR/h  (a força no pneu que tira a frente do chão);
     2) a força que cada marcha consegue pôr no pneu no pico de torque;
     3) o que a SIMULAÇÃO faz: marcha x corpo do piloto, entrando com o pneu no pico;
     4) a largada do zero com o piloto soltando o manete em 0,6 s;
     5) com e sem controle de empinada.
   Node: node pecas/teste_empinada.js */
var F = require('../moto-fisica.js');
var f = F.FICHA, M = F.MASSA, G = 9.81;
var XR = f.entreEixos - f.xf;
function pct(x) { return (100 * x).toFixed(1) + '%'; }
function gr(x) { return (x * 180 / Math.PI).toFixed(1) + '°'; }
function ratioDe(m) { return f.relacoes[m - 1] * f.primaria * f.finalDrive; }

// ---------------------------------------------------------------- 1) LIMIAR
console.log('=== 1) O LIMIAR DA EMPINADA (a conta, não o desenho) ===');
console.log('massa do conjunto ......... ' + M + ' kg (moto ' + f.massaMoto + ' + piloto ' + f.massaPiloto + ')');
console.log('CG -> eixo traseiro (XR) .. ' + XR.toFixed(3) + ' m   |   altura do CG (h) ' + f.h.toFixed(2) + ' m');
console.log('limiar = M*g*XR/h ......... ' + Math.round(F.FORCA_EMPINA) + ' N = ' +
  (F.FORCA_EMPINA / M).toFixed(2) + ' m/s² = ' + (F.FORCA_EMPINA / M / G).toFixed(2) + ' g');
console.log('equilíbrio (CG sobre o contato traseiro) = ' + gr(Math.atan(XR / f.h)) +
  ' — acima disso não existe equilíbrio, a moto laça');
console.log('');

// ---------------------------------------------------------------- 2) MARCHA
console.log('=== 2) FORÇA NO PNEU POR MARCHA (torque de pico, ' + f.tqRpm + ' rpm) ===');
var limCorpo = M * G * (XR - f.cgPuxao) / (f.h + f.cgPuxaoH);
console.log('marcha | força no pneu | % limiar (corpo no lugar) | % (corpo atrás) | empina?');
for (var m = 1; m <= 6; m++) {
  var Fwh = f.tqNm * ratioDe(m) * f.EFF / f.R;
  var a = Fwh / F.FORCA_EMPINA, b = Fwh / limCorpo;
  console.log('  ' + m + 'ª   |  ' + String(Math.round(Fwh)).padStart(5) + ' N   |          ' + pct(a) +
    '         |      ' + pct(b) + '     | ' + (b >= 1 ? 'SIM' : (a >= 1 ? 'só com o corpo atrás' : 'NÃO')));
}
console.log('corpo atrás = ' + f.cgPuxao.toFixed(3) + ' m de CG (' + f.massaPiloto + ' kg × 0,25 m ÷ ' + M +
  ' kg) => limiar ' + Math.round(limCorpo) + ' N, ou seja ' + pct(limCorpo / F.FORCA_EMPINA) + ' do normal');
console.log('');

// ---------------------------------------------------------------- 3) SIMULAÇÃO
// Entra com o pneu JÁ no pico de escorregamento (12%): é o instante em que o piloto
// aplica o gás. Com escorregamento zero o modelo de pneu ainda não tem força para dar
// (primeira amostra não vale como resposta).
function monta(marcha, kmh, puxar, assist) {
  var st = F.cria(1);
  st.marcha = marcha; st.v = kmh / 3.6;
  st.w = st.v / f.R; st.we = st.w * ratioDe(marcha);
  st.emb = 1; st.sRelax = f.sPico; st.slip = f.sPico;
  st.puxar = puxar; st.assist = assist;
  return st;
}
function roda(st, seg) {
  var dt = 0.002, n = Math.round(seg / dt), maxT = 0, tMax = null, fxmax = 0;
  for (var i = 0; i < n; i++) {
    F.passo(st, dt, { gas: 1, meiaPista: 99, puxar: st.puxar, assist: st.assist, embManual: 1 });
    if (st.theta > maxT) { maxT = st.theta; tMax = i * dt; }
    if (st.fx > fxmax) fxmax = st.fx;
    if (st.tombou) break;
  }
  return { max: maxT, tMax: tMax, fxmax: fxmax };
}
console.log('=== 3) SIMULAÇÃO: 2 s de acelerador em cheio, embreagem solta ===');
console.log('caso      | corpo  | força máx no pneu | ângulo máx | em | tombou');
[[1, 60], [1, 80], [1, 95], [2, 80], [2, 110], [3, 120]].forEach(function (c) {
  [0, 1].forEach(function (pux) {
    var st = monta(c[0], c[1], pux, true);
    var r = roda(st, 2.0);
    console.log((c[0] + 'ª ' + c[1] + ' km/h').padEnd(10) + '| ' + (pux ? 'atrás ' : 'lugar ') + ' |     ' +
      String(Math.round(r.fxmax)).padStart(5) + ' N       |   ' + gr(r.max).padStart(6) + '   | ' +
      (r.max > 0.05 ? (r.tMax * 1000).toFixed(0) + ' ms' : '  —  ') + ' | ' + (st.tombou ? 'SIM' : 'não'));
  });
});
console.log('');

// ---------------------------------------------------------------- 4) LARGADA
console.log('=== 4) LARGADA DO ZERO (manete puxado, solto em 0,6 s) ===');
[0, 1].forEach(function (pux) {
  var st = F.cria(1), dt = 0.004, maxT = 0, tMax = null, fxmax = 0, t100 = null;
  st.emb = 0;   // piloto LARGA com o manete puxado: embreagem aberta
  for (var i = 0; i < 750; i++) {
    var tt = i * dt, emb = Math.min(1, Math.max(0, (tt - 0.25) / 0.6));
    F.passo(st, dt, { gas: 1, embManual: emb, meiaPista: 99, puxar: pux });
    if (st.theta > maxT) { maxT = st.theta; tMax = tt; }
    if (st.fx > fxmax) fxmax = st.fx;
    if (t100 === null && st.v * 3.6 >= 100) t100 = tt;
  }
  console.log('corpo ' + (pux ? 'atrás ' : 'lugar ') + ': força máx ' + Math.round(fxmax) + ' N | ângulo máx ' +
    gr(maxT) + ' aos ' + (tMax === null ? '—' : (tMax * 1000).toFixed(0) + ' ms') +
    ' | 0-100 km/h ' + (t100 === null ? '—' : t100.toFixed(2) + ' s'));
});

// ---------------------------------------------------------------- 5) CONTROLE
console.log('');
console.log('=== 5) CONTROLE DE EMPINADA (o único pedaço não-físico) ===');
[true, false].forEach(function (assist) {
  var st = monta(1, 80, 1, assist);
  var r = roda(st, 4.0);
  console.log((assist ? 'com controle ' : 'sem controle ') + ': ângulo máx ' + gr(r.max) +
    ' | tombou? ' + (st.tombou ? 'SIM — ' + st.aviso : 'não'));
});
