/* teste_sem_ajuda.js — a empinada DEPOIS de tirar a ajuda da moto (dono, 23/11)
   "a moto nao pode ajudar o jogador. segurando o angulo e' ele quem tem que ir
    controlando, se nao ele cai" + "teve hora que a moto empinou levemente a frente
    mesmo estando parada".

   Mede com o modulo real, sem desenho:
     1) PARADO com o manete puxado e gas em cheio -> a frente NAO pode subir (Tcl = 0);
     2) PARADO com o manete solto e sem gas (lenta) -> tambem nao pode subir;
     3) LARGADA sem ajuda: onde a moto passa do ponto e tomba (tempo e angulo);
     4) O JOGADOR no comando: gas modulado segura o angulo sem tombar (e' controlavel);
     5) FREIO TRASEIRO derruba a frente (a alavanca que o jogador ganhou).
   Node: node pecas/teste_sem_ajuda.js */
var F = require('../moto-fisica.js');
var f = F.FICHA;
function gr(x) { return (x * 180 / Math.PI).toFixed(1) + '°'; }
function ratioDe(m) { return f.relacoes[m - 1] * f.primaria * f.finalDrive; }

// ------------------------------------------------------------------ 1) PARADO
console.log('=== 1) PARADO, manete PUXADO, gas em cheio (3 s) ===');
var st = F.cria(1), maxT = 0, fM = 0;
st.emb = 0;
for (var i = 0; i < 750; i++) {
  F.passo(st, 0.004, { gas: 1, embManual: 0, puxar: 1, meiaPista: 99 });
  if (st.theta > maxT) maxT = st.theta;
  if (st.fMotor > fM) fM = st.fMotor;
}
console.log('rpm ' + Math.round(F.rpm(st)) + ' | v ' + (st.v * 3.6).toFixed(2) + ' km/h' +
  ' | fMotor max ' + Math.round(fM) + ' N | angulo max ' + gr(maxT) + ' | tombou ' + (st.tombou ? 'SIM' : 'nao'));

// ------------------------------------------------------------------ 2) LENTA
console.log('');
console.log('=== 2) PARADO, embreagem SOLTA, sem gas (lenta, 3 s) ===');
var st2 = F.cria(1), maxT2 = 0;
for (var j = 0; j < 750; j++) {
  F.passo(st2, 0.004, { gas: 0, embManual: 1, puxar: 1, meiaPista: 99 });
  if (st2.theta > maxT2) maxT2 = st2.theta;
}
console.log('rpm ' + Math.round(F.rpm(st2)) + ' | v ' + (st2.v * 3.6).toFixed(2) + ' km/h' +
  ' | angulo max ' + gr(maxT2));

// ------------------------------------------------------------------ 3) LARGADA SEM AJUDA
console.log('');
console.log('=== 3) LARGADA SEM AJUDA: soltando o manete em 0,25 s a 1,0 s ===');
[0, 1].forEach(function (pux) {
  var s = F.cria(1), dt = 0.004, mx = 0, tPonto = null, tTombou = null;
  s.emb = 0;
  for (var k = 0; k < 1500; k++) {          // 6 s
    var tt = k * dt, emb = Math.min(1, Math.max(0, (tt - 0.25) / 0.75));
    F.passo(s, dt, { gas: 1, embManual: emb, meiaPista: 99, puxar: pux });
    if (s.theta > mx) mx = s.theta;
    if (tPonto === null && s.theta >= Math.atan((f.entreEixos - f.xf) / f.h)) tPonto = tt;
    if (s.tombou && tTombou === null) { tTombou = tt; break; }
  }
  console.log('corpo ' + (pux ? 'atras  ' : 'no meio') + ': angulo max ' + gr(mx) +
    ' | passou do equilibrio (51°) em ' + (tPonto === null ? '—' : tPonto.toFixed(2) + ' s') +
    ' | tombou em ' + (tTombou === null ? 'nao' : tTombou.toFixed(2) + ' s') +
    ' | v ' + (s.v * 3.6).toFixed(0) + ' km/h' + (s.aviso ? ' | ' + s.aviso : ''));
});

// ------------------------------------------------------------------ 4) JOGADOR NO COMANDO
console.log('');
console.log('=== 4) O JOGADOR CONTROLA (gas modulado, sem ajuda) ===');
[0, 1].forEach(function (pux) {
  var s = F.cria(1), dt = 0.004, mx = 0, mn = 9, seg = 0, segAlvo = 0;
  s.emb = 0;
  var alvo = 0.62;                            // rad: ~35°, abaixo do equilibrio de 51°
  for (var k = 0; k < 2500; k++) {            // 10 s
    var tt = k * dt, emb = Math.min(1, Math.max(0, (tt - 0.25) / 0.75));
    // piloto humano: sobe o gas quando o angulo cai, alivia quando passa do alvo
    var gas = s.theta > alvo ? 0.15 : 1;
    if (s.theta > alvo + 0.12) gas = 0;
    F.passo(s, dt, { gas: gas, embManual: emb, meiaPista: 99, puxar: pux });
    if (tt > 1.0) {
      if (s.theta > mx) mx = s.theta;
      if (s.theta < mn) mn = s.theta;
      if (Math.abs(s.theta - alvo) < 0.12) segAlvo += dt;
      seg += dt;
    }
    if (s.tombou) break;
  }
  console.log('corpo ' + (pux ? 'atras  ' : 'no meio') + ': angulo ' + gr(mn) + '..' + gr(mx) +
    ' | ficou dentro de +-7° do alvo em ' + (100 * segAlvo / Math.max(seg, 0.001)).toFixed(0) + '% do tempo' +
    ' | tombou: ' + (s.tombou ? 'SIM' : 'nao') + ' | v ' + (s.v * 3.6).toFixed(0) + ' km/h');
});

// ------------------------------------------------------------------ 5) FREIO
console.log('');
console.log('=== 5) FREIO TRASEIRO DERRUBA A FRENTE (alavanca do jogador) ===');
(function () {
  var s = F.cria(1), dt = 0.004;
  s.emb = 1; s.marcha = 1; s.v = 70 / 3.6; s.w = s.v / f.R; s.we = s.w * ratioDe(1);
  s.theta = 0.75; s.thetaP = 0;
  // primeiro estabiliza com gas em cheio (sem freio) e mede onde para
  for (var k = 0; k < 250; k++) F.passo(s, dt, { gas: 1, embManual: 1, meiaPista: 99, puxar: 1 });
  var semFreio = s.theta;
  // agora pisa no freio
  var t125 = null;
  for (var k2 = 0; k2 < 500; k2++) {
    F.passo(s, dt, { gas: 0, freio: 1, embManual: 1, meiaPista: 99, puxar: 1 });
    if (t125 === null && s.theta <= 0.35) t125 = k2 * dt;
  }
  console.log('com gas em cheio o angulo estabilizou em ' + gr(semFreio) +
    ' | com freio traseiro chegou a ' + gr(s.theta) + ' em ' + (t125 === null ? '—' : t125.toFixed(2) + ' s') +
    ' | v ' + (s.v * 3.6).toFixed(0) + ' km/h');
})();
