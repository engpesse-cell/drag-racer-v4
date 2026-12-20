// teste do trem de forca da moto em Node (sem navegador)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const F = require('/var/www/bancada/moto-fisica.js');

function roda(nome, cmdFn, dur, trocaAuto) {
  const st = F.cria();
  const dt = 1 / 120;
  let t0_100 = null, t0_200 = null, maxSlip = 0, maxTheta = 0, maxRpm = 0, vMax = 0;
  let marchaUsada = st.marcha;
  for (let t = 0; t < dur; t += dt) {
    const cmd = cmdFn(st, t);
    if (trocaAuto && !cmd.trocar) {
      // troca so com o pneu agarrado (girando em falso, o giro do motor mente)
      const rpm = F.rpm(st);
      if (rpm > 10200 && Math.abs(st.slip) < 0.30 && st.marcha < 6 && st.theta < 0.25) cmd.trocar = +1;
    }
    F.passo(st, dt, cmd);
    const kmh = st.v * 3.6;
    if (t0_100 === null && kmh >= 100) t0_100 = t;
    if (t0_200 === null && kmh >= 200) t0_200 = t;
    maxSlip = Math.max(maxSlip, Math.abs(st.slip));
    maxTheta = Math.max(maxTheta, st.theta);
    maxRpm = Math.max(maxRpm, F.rpm(st));
    vMax = Math.max(vMax, kmh);
    marchaUsada = st.marcha;
    if (st.tombou) break;
  }
  console.log(`--- ${nome}`);
  console.log(`  0-100: ${t0_100 === null ? 'nao chegou' : t0_100.toFixed(2) + ' s'}` +
    ` | 0-200: ${t0_200 === null ? 'nao chegou' : t0_200.toFixed(2) + ' s'}` +
    ` | vMax: ${vMax.toFixed(1)} km/h | marcha final: ${marchaUsada}`);
  console.log(`  slip max: ${maxSlip.toFixed(3)} | empinada max: ${F.graus(maxTheta).toFixed(1)} graus` +
    ` | rpm max: ${maxRpm.toFixed(0)} | tombou: ${st.tombou} | aviso: "${st.aviso}"`);
  return st;
}

// 1) embreagem automatica (controle de largada) + troca no corte
roda('AUTO: gas 100%, troca em 10.500', (st) => ({ gas: 1 }), 30, true);

// 2) embreagem manual: segura no pedal, sobe giro e SOLTA DE UMA VEZ
roda('MANUAL: larga soltando de uma vez (8000 rpm)', (st, t) => {
  if (t < 1.2) return { gas: 1, embManual: 0 };       // pedal no fundo, motor gira
  return { gas: 1, embManual: 1 };                    // solta tudo
}, 12, true);

// 3) embreagem manual com mao boa: solta progressivo em 1,2 s
roda('MANUAL: solta progressivo (mao boa)', (st, t) => {
  if (t < 0.8) return { gas: 1, embManual: 0 };
  const k = Math.min(1, (t - 0.8) / 1.2);
  return { gas: 1, embManual: k };
}, 30, true);

// 4) meia embreagem segurando em 0,55 s para nao empinar
roda('MANUAL: controle fino (embreagem 35%)', (st, t) => {
  if (t < 0.8) return { gas: 1, embManual: 0 };
  if (t < 2.5) return { gas: 1, embManual: 0.35 };
  return { gas: 1, embManual: 1 };
}, 30, true);

// 5) inclinacao vinda do mouse: pede a faixa +3 m a 120 km/h
const st = F.cria();
st.v = 120 / 3.6;
let leanMax = 0;
for (let i = 0; i < 240; i++) {
  F.passo(st, 1 / 60, { gas: 0.5, alvoLane: 3 });
  leanMax = Math.max(leanMax, Math.abs(st.lean));
}
console.log('--- LATERAL (mouse pede faixa +3 m a 120 km/h)');
console.log(`  lean max: ${F.graus(leanMax).toFixed(1)} graus | lean final: ${F.graus(st.lean).toFixed(1)} graus` +
  ` | faixa: ${st.lane.toFixed(2)} m | vlat final: ${st.vlat.toFixed(2)} m/s | aviso: "${st.aviso}"`);

// 7) empinada de potencia: 1a marcha, 40 km/h, embreagem travada, gas no fundo
const st3 = F.cria();
st3.v = 40 / 3.6;
st3.w = st3.v / F.FICHA.R;
st3.we = st3.w * F.RATIOS[0];
let thMax = 0, thT = 0;
for (let i = 0; i < 180; i++) {
  F.passo(st3, 1 / 60, { gas: 1, embManual: 1 });
  if (st3.theta > thMax) { thMax = st3.theta; thT = i / 60; }
}
console.log('--- EMPINADA DE POTENCIA (1a, 40 km/h, gas 100%)');
console.log(`  empinada max: ${F.graus(thMax).toFixed(1)} graus em ${thT.toFixed(2)} s` +
  ` | kmh ao final: ${(st3.v*3.6).toFixed(1)} | tombou: ${st3.tombou} | aviso: "${st3.aviso}"`);
console.log(`  forca no pneu: ${st3.fx.toFixed(0)} N vs limiar de empinada: ${F.FORCA_EMPINA.toFixed(0)} N`);
const st2 = F.cria();
st2.v = 100 / 3.6;
for (let i = 0; i < 120; i++) F.passo(st2, 1 / 60, { gas: 0.5, leanAlvo: 60 * Math.PI / 180 });
console.log('--- LIMITE (pedindo 60 graus a 100 km/h)');
console.log(`  lean: ${F.graus(st2.lean).toFixed(1)} graus (limite ${F.graus(F.maxLean).toFixed(1)})` +
  ` | quedou: ${st2.quedou.toFixed(2)} | aviso: "${st2.aviso}"`);
