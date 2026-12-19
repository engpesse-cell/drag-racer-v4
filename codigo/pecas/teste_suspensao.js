// Suspensao + freio da moto: mola/amortecedor, mergulho, agachamento e parada.
// Roda sem navegador: mesmo modulo que o jogo carrega.
var MF = require('/var/www/bancada/moto-fisica.js');
function r1(x) { return Math.round(x * 10) / 10; }

// ---------- 1) largada: agachamento (squat) ----------
var st = MF.cria();
var h = 1 / 240, t = 0, linha = [];
for (var i = 0; i < 240 * 4; i++) {
  MF.passo(st, h, { gas: 1, embManual: 1, freio: 0, meiaPista: 99 });
  t += h;
  if (Math.abs(t - 0.25) < h / 2 || Math.abs(t - 1) < h / 2 || Math.abs(t - 2) < h / 2 || Math.abs(t - 4) < h / 2) {
    linha.push({ t: r1(t), kmh: r1(st.v * 3.6), nF: Math.round(st.nF), nR: Math.round(st.nR),
      sF_mm: Math.round(st.sF * 1000), sT_mm: Math.round(st.sT * 1000),
      pitch_graus: r1(st.pitchSusp * 180 / Math.PI) });
  }
}
console.log('LARGADA (gas 100%, 1a marcha)');
linha.forEach(function (l) { console.log(JSON.stringify(l)); });

// ---------- 2) freio: mergulho do garfo e distancia de parada ----------
// CONDICAO INICIAL CONSISTENTE: roda rolando com o motor na marcha. Com a roda
// travada em w=0 o motor arrasta pelo disco e o numero mente.
function roda(v, m) {
  var R = 0.3109, rat = [2.615, 1.937, 1.526, 1.285, 1.136, 1.043][m - 1] * 1.596 * (43 / 18);
  var s = MF.cria(); s.v = v; s.marcha = m; s.w = v / R; s.we = s.w * rat; return s;
}
var st2 = roda(100 / 3.6, 4);
var dist0 = st2.dist, picoDive = 0, picoDecel = 0, t2 = 0, parou = -1;
for (var j = 0; j < 240 * 15; j++) {
  MF.passo(st2, h, { gas: 0, embManual: 1, freio: 1, meiaPista: 99 });
  t2 += h;
  var dive = (st2.sF - 0.030) * 1000;
  if (dive > picoDive) picoDive = dive;
  if (-st2.a > picoDecel) picoDecel = -st2.a;
  if (st2.v <= 0.05) { parou = t2; break; }
}
console.log('\nFREIO (100 km/h, pedal no fundo)');
console.log(JSON.stringify({ tempo_s: r1(parou), distancia_m: r1(st2.dist - dist0),
  mergulho_garfo_mm: Math.round(picoDive), desacel_max_g: r1(picoDecel / 9.81),
  sF_mm: Math.round(st2.sF * 1000), sT_mm: Math.round(st2.sT * 1000),
  pitch_graus: r1(st2.pitchSusp * 180 / Math.PI), v_final: r1(st2.v) }));

// ---------- 3) curso: nao passa do fim de curso ----------
var st3 = MF.cria();
st3.v = 60 / 3.6; st3.marcha = 3;
var dur = 0, maxF = 0, maxT = 0;
for (var k = 0; k < 240 * 6; k++) {
  MF.passo(st3, h, { gas: 1, embManual: 1, freio: 0, meiaPista: 99 });
  if (st3.topou) dur += h;
  if (st3.sF > maxF) maxF = st3.sF;
  if (st3.sT > maxT) maxT = st3.sT;
}
console.log('\nCURSO (acelerando de 60 km/h por 6 s)');
console.log(JSON.stringify({ cursoF_mm: Math.round(maxF * 1000), cursoT_mm: Math.round(maxT * 1000),
  limite_F_mm: 120, limite_T_mm: 130, segundos_no_batente: r1(dur) }));
