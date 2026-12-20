// Corvette C6 Z06 — UM CARRO = UM ARQUIVO.
// Carro novo = copiar este arquivo, trocar os numeros pela ficha e registrar em
// carros/index.js (duas linhas). O nucleo (fisica.js) NAO muda.
export default {
  id: 'corvette',

    nome: 'Corvette C6 Z06',
    massa: 1421, dist_peso: 0.52, roda: 0.34, h_cg: 0.46, entre_eixos: 2.685,
    corte: 7000, idle: 800,
    marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], final: 3.42,
    // curva de torque do LS7 (Nm por rpm) — GM: 637 Nm @ 4800, 505 cv @ 6300
    curva: [[800, 300], [1500, 420], [2500, 520], [3500, 590], [4800, 637], [5500, 620], [6300, 560], [7000, 470]],
    I_motor: 0.25, I_roda: 2.5,
    Tcap_max: 900,
    mu: 1.15, slip_pico: 0.12, mu_liso: 0.95,
    cd: 0.34, area: 1.90,   // ficha: Cd 0,34 e area frontal 1,90 m2,
  pecas: { motor: 'ls7_fabrica', cambio: 'tr6060_fabrica', diferencial: 'final_342', embreagem: 'dual_fabrica', pneu: 'ps2_325', acessorio: 'shift_light_z06' },
  modos: { automatico: false, manualH: true, borboleta: false, revMatch: false },
};
