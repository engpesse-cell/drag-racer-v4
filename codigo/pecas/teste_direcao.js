// teste_direcao.js — prova medida da liberdade lateral e da colisao da moto.
// dado manda: estado e' do moto-fisica.js real, nao do desenho 3D.
const MF = require('/var/www/bancada/moto-fisica.js');

function roda(nome, cmd, seg, v0) {
  const st = MF.cria();
  st.v = v0 || 0;
  st.w = st.v / MF.FICHA.R;
  const dt = 1 / 120;
  let laneMax = 0, leanMax = 0, avisos = new Set(), quedou = 0;
  for (let t = 0; t < seg; t += dt) {
    MF.passo(st, dt, cmd);
    laneMax = Math.max(laneMax, Math.abs(st.lane));
    leanMax = Math.max(leanMax, Math.abs(st.lean));
    if (st.aviso) avisos.add(st.aviso);
    quedou = Math.max(quedou, st.quedou || 0);
  }
  console.log(JSON.stringify({
    caso: nome,
    kmh: +(st.v * 3.6).toFixed(1),
    lean_graus: +MF.graus(st.lean).toFixed(1),
    lean_max_graus: +MF.graus(leanMax).toFixed(1),
    lane_m: +st.lane.toFixed(2),
    lane_max_m: +laneMax.toFixed(2),
    psi_graus: +MF.graus(st.psi).toFixed(1),
    vlat: +st.vlat.toFixed(2),
    marcha: st.marcha,
    avisos: [...avisos],
    quedou: +quedou.toFixed(2)
  }));
}

// 1) reto a 100 km/h, sem tocar no guidon
roda('reto_sem_guidon_100kmh', { gas: 0.35, steer: 0 }, 3, 27.8);
// 2) guidon todo para a direita a 100 km/h (sai da linha?)
roda('guidon_direita_100kmh', { gas: 0.35, steer: 1 }, 2, 27.8);
// 3) guidon a esquerda a 60 km/h
roda('guidon_esquerda_60kmh', { gas: 0.2, steer: -1 }, 2, 16.7);
// 4) direita ate bater na murreta a 150 km/h
roda('direita_ate_murreta_150kmh', { gas: 0.6, steer: 1 }, 6, 41.7);
// 5) largada de 0 com embreagem automatica (peso na traseira)
roda('largada_0_em_3s', { gas: 1, steer: 0 }, 3, 0);
