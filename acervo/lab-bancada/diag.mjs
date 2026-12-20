// DIAGNOSTICO dos 2 vermelhos — onde exatamente cada um acontece
import { estadoInicial, passo, TAU } from './trem.js';

const CORVETTE = {
  nome: 'Corvette C6 Z06', massa: 1421, roda: 0.34, dist_peso: 0.52,
  idle: 800, corte: 7000, I_motor: 0.25, I_roda: 2.5, Tcap: 900,
  mu: 1.15, mu_liso: 0.95, slip_pico: 0.09,
  marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], final: 3.42,
  curva: [[800, 420], [2000, 520], [3500, 600], [4800, 637], [6000, 590], [7000, 520]],
};
const FERRARI = {
  nome: 'Ferrari 458', massa: 1485, roda: 0.335, dist_peso: 0.48,
  idle: 850, corte: 9000, I_motor: 0.22, I_roda: 2.5, Tcap: 950,
  mu: 1.42, mu_liso: 1.05, slip_pico: 0.09,
  marchas: [3.00, 2.21, 1.63, 1.28, 1.05, 0.88, 0.74], final: 5.14,
  curva: [[850, 380], [2000, 460], [4000, 510], [6000, 540], [7500, 530], [9000, 470]],
};

const qual = process.argv[2] || 'tudo';

function largada(c, solta) {
  const st = estadoInicial(c, 1);
  st.pedal = 1; st.embreagem = solta ? 1 : 0; st.embAtual = solta ? 0 : 1;
  if (solta) for (let i = 0; i < 42; i++) passo(st, c, 1 / 60);
  const giroAntes = st.rpm;
  if (solta) st.embreagem = 0;
  console.log(`\n=== ${c.nome} · largada ${solta ? 'SOLTANDO a embreagem' : 'embreagem fechada'} · giro antes ${Math.round(giroAntes)}`);
  console.log('  t(s)    rpm   km/h   Fx(N)  Tclt  engate  estado');
  let menor = 1e9;
  for (let f = 0; f < 180; f++) {
    passo(st, c, 1 / 60);
    menor = Math.min(menor, st.rpm);
    if (f < 15 || f % 15 === 0)
      console.log(`  ${((f + 1) / 60).toFixed(3)}  ${Math.round(st.rpm).toString().padStart(5)}  ${(st.v * 3.6).toFixed(1).padStart(5)}  ${Math.round(st.Fx).toString().padStart(6)}  ${Math.round(st.Tclt).toString().padStart(4)}  ${st.embAtual.toFixed(2).padStart(5)}  ${st.estadoEmb}${st.ignicao ? '' : ' MORTO'}`);
  }
  console.log(`  fim 3 s: ${(st.v * 3.6).toFixed(1)} km/h · menor giro ${Math.round(menor)}`);
}

function crepe(c) {
  const st = estadoInicial(c, 1);
  console.log(`\n=== ${c.nome} · creep (1a, pe fora) 3 s`);
  for (let f = 0; f < 180; f++) {
    passo(st, c, 1 / 60);
    if (f % 30 === 0) console.log(`  ${((f + 1) / 60).toFixed(1)}s ${(st.v * 3.6).toFixed(1)} km/h · ${Math.round(st.rpm)} rpm · Tclt ${Math.round(st.Tclt)} · ${st.estadoEmb}`);
  }
  console.log(`  fim: ${(st.v * 3.6).toFixed(1)} km/h a ${Math.round(st.rpm)} rpm · vivo ${st.ignicao}`);
}

if (qual === 'tudo' || qual === 'largada') { largada(CORVETTE, false); largada(CORVETTE, true); largada(FERRARI, false); largada(FERRARI, true); }
if (qual === 'tudo' || qual === 'crepe') { crepe(CORVETTE); crepe(FERRARI); }
