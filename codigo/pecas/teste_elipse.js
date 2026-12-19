
// Prova do circulo de atrito: inclinar gasta tracao.
const MF = require('/var/www/bancada/moto-fisica.js');
const G = 9.81;
function roda(steer, seg) {
  const st = MF.cria(1);
  for (let i = 0; i < seg * 200; i++) {
    MF.passo(st, 0.005, { gas: 1, freio: 0, embManual: 1, steer: steer, meiaPista: 99 });
  }
  return st;
}
const r = [];
for (const a of [0, 0.5, 0.8, 1.0]) {
  const st = roda(a, 6);
  r.push({
    steer: a,
    lean_graus: +MF.graus(st.lean).toFixed(1),
    kmh: +MF.kmh(st).toFixed(1),
    lane_m: +st.lane.toFixed(2),
    nR_kN: +(st.nR / 1000).toFixed(2),
    nF_kN: +(st.nF / 1000).toFixed(2),
    fx_N: +st.fx.toFixed(0),
    gripLon_N: +st.gripLon.toFixed(0),
    aviso: st.aviso || ''
  });
}
console.log(JSON.stringify(r, null, 1));
