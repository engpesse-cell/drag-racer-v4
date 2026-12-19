// Ferrari 458 Italia — UM CARRO = UM ARQUIVO.
export default {
  id: 'ferrari',

    nome: 'Ferrari 458 Italia',
    tracao: 'traseiro',   // eixo motriz (ficha): o borrachão esquenta este eixo
    massa: 1485, dist_peso: 0.42, roda: 0.335, h_cg: 0.42, entre_eixos: 2.65,
    corte: 9000, idle: 850,
    marchas: [3.08, 2.19, 1.63, 1.29, 1.04, 0.84, 0.69], final: 5.14,
    curva: [[850, 250], [2000, 400], [3000, 470], [4000, 510], [6000, 540], [7500, 520], [8500, 490], [9000, 455]],
    I_motor: 0.22, I_roda: 2.5,
    Tcap_max: 850,
    mu: 1.55, slip_pico: 0.12, mu_liso: 1.00,
    cd: 0.33, area: 1.95,   // ficha: Cd 0,33 e area frontal 1,95 m2,
  pecas: { motor: 'f136_fabrica', cambio: 'dct7_fabrica', diferencial: 'final_514', embreagem: 'dual_fabrica', pneu: 'pzero_335', acessorio: 'shift_light_z06' },
  modos: { automatico: true, manualH: false, borboleta: true, revMatch: true },   // DCT: blip de fabrica
  // VÃO DO MOTOR — número do PALCO (vaos-motor.js, 21/11 v7): dentro:true, 6/6 folgas,
  // a mais apertada 0,080 m, 3,346 m do bico. Print: xr_ferrari.png.
  vaoMotor: { x: 0, y: 0.52, z: 1.08, ang: 0, esc: 0.9 },
  carro3d: 'ferrari',
  comprimento: 4.53,
  // DADOS REAIS (ordem do dono 17/11): ano/geracao + fonte da ficha.
  ano: '2009-2015',
  geracao: '458 Italia (F142)',
  fonte: 'Ferrari SpA — scheda tecnica ufficiale 458 Italia (2009): 4.499 cm3 V8 F136, 570 CV a 9.000 rpm, 540 Nm a 6.000 rpm, 1.485 kg, cambio F1 DCT de 7 marchas, Cd 0,33 / area frontal 1,95 m2; curva de torque conferida em dyno (WHIPPD 458) — ver conhecimento/04-LAUDO-PRONTIDAO-1611.md',
};
