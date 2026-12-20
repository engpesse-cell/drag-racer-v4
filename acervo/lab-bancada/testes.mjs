// TESTES DA BANCADA — reprovam o build. Criterio escrito, nao "parece bom".
import { estadoInicial, passo, TAU } from './trem.js';

const CORVETTE = {
  nome: 'Corvette C6 Z06', massa: 1421, roda: 0.34, dist_peso: 0.52,
  idle: 800, corte: 7000, I_motor: 0.25, I_roda: 2.5, Tcap: 900,
  mu: 1.15, mu_liso: 0.95, slip_pico: 0.09, h_cg: 0.47, entre_eixos: 2.686,
  marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], final: 3.42,
  curva: [[800, 420], [2000, 520], [3500, 600], [4800, 637], [6000, 590], [7000, 520]],
};

const FERRARI = {
  nome: 'Ferrari 458', massa: 1485, roda: 0.335, dist_peso: 0.48,
  idle: 850, corte: 9000, I_motor: 0.22, I_roda: 2.5, Tcap: 950,
  mu: 1.42, mu_liso: 1.05, slip_pico: 0.09, h_cg: 0.44, entre_eixos: 2.650,
  marchas: [3.00, 2.21, 1.63, 1.28, 1.05, 0.88, 0.74], final: 5.14,
  curva: [[850, 380], [2000, 460], [4000, 510], [6000, 540], [7500, 530], [9000, 470]],
};

let falhas = 0;
const ok = (nome, cond, detalhe) => {
  console.log(`${cond ? 'PASSOU' : 'FALHOU'} · ${nome}${detalhe ? ' · ' + detalhe : ''}`);
  if (!cond) falhas++;
};

function render(id, c, seg, prepara) {
  const st = estadoInicial(c);
  if (prepara) prepara(st, c);
  const amostras = { fx: [], rpm: [], kmh: [], estado: [] };
  const FRAME = 1 / 60;
  for (let t = 0; t < seg; t += FRAME) {
    passo(st, c, FRAME);
    amostras.fx.push(st.Fx); amostras.rpm.push(st.rpm);
    amostras.kmh.push(st.v * 3.6); amostras.estado.push(st.estadoEmb);
  }
  return { st, amostras };
}

for (const c of [CORVETTE, FERRARI]) {
  // 1) ROLANDO em 1a, pe fora: a forca no pneu NAO pode inverter de sinal
  const rol = render(c.nome, c, 3, (st, cc) => {
    st.marcha = 1; st.v = 25 / 3.6; st.wRoda = st.v / cc.roda;
    // regiao de regime: o motor ja acompanha a roda (senao a 1a travada da um salto
    // que e artefato do setup, nao do modelo)
    st.rpm = st.wRoda * cc.marchas[0] * cc.final * 60 / (2 * Math.PI);
    st.wEng = st.rpm * 2 * Math.PI / 60;
  });
  let inv = 0;
  for (let i = 1; i < rol.amostras.fx.length; i++)
    if (Math.sign(rol.amostras.fx[i]) !== Math.sign(rol.amostras.fx[i - 1]) && Math.abs(rol.amostras.fx[i]) > 100) inv++;
  const saltos = [];
  for (let i = 1; i < rol.amostras.rpm.length; i++) saltos.push(Math.abs(rol.amostras.rpm[i] - rol.amostras.rpm[i - 1]));
  saltos.sort((a, b) => b - a);
  ok(`${c.nome} rolando: sem inversao de forca`, inv === 0, `${inv} inversoes`);
  ok(`${c.nome} rolando: giro estavel`, saltos[0] < 60, `pior salto ${Math.round(saltos[0])} rpm/quadro`);

  // 2) LARGADA pe no fundo: nao pode ficar parado
  const lar = render(c.nome, c, 5, (st) => { st.marcha = 1; st.pedal = 1; });
  const parado = lar.amostras.kmh.filter((k, i) => i > 20 && i < 60 && k < 0.5).length;
  ok(`${c.nome} largada: sai do lugar`, parado === 0, `3 s: ${lar.amostras.kmh[179].toFixed(0)} km/h`);
  ok(`${c.nome} largada: 60 km/h em 5 s`, lar.amostras.kmh.some(k => k >= 60), `max ${Math.max(...lar.amostras.kmh).toFixed(0)} km/h`);

  // 2b) LARGADA REAL: sobe o giro e SO ENTAO fecha a embreagem (scenario do dono).
  //     Tem que sair puxando: sem morrer, sem travar, chegando a 50 km/h em 3 s.
  {
    const st = estadoInicial(c, 1);
    st.pedal = 1; st.embreagem = 1;                  // embreagem aberta (pedal pisado)
    for (let i = 0; i < 42; i++) passo(st, c, 1 / 60);   // 0,7 s subindo o giro
    const giroAntes = st.rpm;
    st.embreagem = 0;                                // solta a embreagem de uma vez
    let menorRpm = 1e9, maxKmh = 0;
    for (let i = 0; i < 180; i++) {                  // 3 s
      passo(st, c, 1 / 60);
      menorRpm = Math.min(menorRpm, st.rpm);
      maxKmh = Math.max(maxKmh, st.v * 3.6);
    }
    ok(`${c.nome} largada soltando a embreagem: chega a 50 km/h em 3 s`, maxKmh >= 50, `max ${maxKmh.toFixed(0)} km/h (giro antes ${Math.round(giroAntes)}, minimo ${Math.round(menorRpm)})`);
    ok(`${c.nome} largada soltando a embreagem: motor nao morre`, menorRpm > 700, `minimo ${Math.round(menorRpm)} rpm`);
  }

  // 3) CURVA de fabrica
  const pico = c.curva.reduce((a, b) => (b[1] > a[1] ? b : a));
  ok(`${c.nome} curva: pico do mapa`, pico[1] > 500 && pico[1] < 700, `${pico[1]} Nm a ${pico[0]} rpm`);

  // 4) DCT/creep: 1a engatada, pe fora, do repouso
  // agora mede o creep de verdade (nao so "nao morreu"): sai sozinho e assenta perto da lenta
  const creep = render(c.nome, c, 3, (st) => { st.marcha = 1; });
  const stC = estadoInicial(c, 1);
  for (let i = 0; i < 600; i++) passo(stC, c, 1 / 60);      // 10 s para assentar
  const kmhC = stC.v * 3.6;
  ok(`${c.nome} creep: sai sozinho em 1a sem morrer`,
    creep.st.ignicao && stC.ignicao && kmhC > 4 && kmhC < 16 && stC.rpm > c.idle * 0.8 && stC.rpm < c.idle * 1.15,
    `assenta em ${kmhC.toFixed(1)} km/h a ${Math.round(stC.rpm)} rpm (3 s: ${creep.amostras.kmh[179].toFixed(1)})`);
}

console.log(falhas === 0 ? '\nBANCADA: TODOS OS TESTES PASSARAM' : `\nBANCADA: ${falhas} TESTE(S) FALHARAM`);
process.exit(falhas === 0 ? 0 : 1);
