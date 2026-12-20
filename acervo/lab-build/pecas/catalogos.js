// pecas/catalogos.js — CATALOGO POR SLOT.
// Cada peca tem preco (novo), precoUsado e `efeito`: os numeros que ela muda NO CARRO.
// O carro so aponta o id da peca; quem aplica o efeito e pecas/index.js.
export const CATALOGOS = {
  motor: {
    ls7_fabrica:   { nome: 'LS7 7.0 de fabrica', preco: 0, precoUsado: 0, efeito: {} },
    ls7_cam:       { nome: 'LS7 com comando (cam)', preco: 18000, precoUsado: 11000,
                     efeito: { curva: [[800, 310], [1500, 430], [2500, 535], [3500, 605], [4800, 655], [5500, 640], [6300, 580], [7000, 490]] } },
    ls7_cam_cab:   { nome: 'LS7 comando + cabecote', preco: 42000, precoUsado: 26000,
                     efeito: { corte: 7400, curva: [[800, 300], [1500, 425], [2500, 540], [3500, 615], [4800, 672], [5500, 668], [6300, 620], [7000, 560], [7400, 500]] } },
    f136_fabrica:  { nome: 'F136 4.5 de fabrica', preco: 0, precoUsado: 0, efeito: {} },
  },
  cambio: {
    tr6060_fabrica:{ nome: 'TR-6060 (6 manual)', preco: 0, precoUsado: 0,
                     efeito: { marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50], final: 3.42, modos: { manualH: true, automatico: false, borboleta: false } } },
    tr6060_curto:  { nome: 'TR-6060 relacoes curtas', preco: 22000, precoUsado: 14000,
                     efeito: { marchas: [2.97, 1.94, 1.38, 1.05, 0.78, 0.55], final: 3.90, modos: { manualH: true, automatico: false, borboleta: false } } },
    dct7_fabrica:  { nome: '7 DCT (dupla embreagem)', preco: 0, precoUsado: 0,
                     efeito: { marchas: [3.08, 2.19, 1.63, 1.29, 1.04, 0.84, 0.69], final: 5.14,
                               modos: { automatico: true, borboleta: true, manualH: false, revMatch: true } } },
  },
  diferencial: {
    final_342: { nome: 'Final 3,42 (fabrica)', preco: 0, precoUsado: 0, efeito: { final: 3.42 } },
    final_390: { nome: 'Final 3,90', preco: 9000, precoUsado: 5200, efeito: { final: 3.90 } },
    final_514: { nome: 'Final 5,14 (fabrica 458)', preco: 0, precoUsado: 0, efeito: { final: 5.14 } },
  },
  embreagem: {
    dual_fabrica:  { nome: 'Embreagem de fabrica', preco: 0, precoUsado: 0, efeito: { Tcap_max: 900 } },
    dual_reforcada:{ nome: 'Disco reforcado (mais capacidade)', preco: 6500, precoUsado: 3800, efeito: { Tcap_max: 1150 } },
  },
  pneu: {
    // `janela` = janela termica do composto em °C. O `mu` acima e' o mu NOMINAL (com o pneu
    // no ponto); fora da janela ele cai: frio rende muFrio x mu, passado do ponto rende
    // muPassado x mu. Quem consome e' o fisica.js (`cfg.pneuJanela`).
    ps2_325:   { nome: 'Michelin PS2 325 (fabrica)', preco: 0, precoUsado: 0,
                 efeito: { mu: 1.15, slip_pico: 0.12,
                           pneuJanela: { tFrio: 35, tIdeal: 90, tLimite: 140, tPassado: 220, muFrio: 0.82, muPassado: 0.64 } } },
    rua_barato:{ nome: 'Pneu de rua barato', preco: 2600, precoUsado: 900,
                 efeito: { mu: 1.42, slip_pico: 0.10,
                           pneuJanela: { tFrio: 35, tIdeal: 75, tLimite: 105, tPassado: 160, muFrio: 0.74, muPassado: 0.55 } } },
    slick:     { nome: 'Slick de pista', preco: 12000, precoUsado: 6000,
                 efeito: { mu: 2.15, slip_pico: 0.14,
                           pneuJanela: { tFrio: 45, tIdeal: 105, tLimite: 125, tPassado: 175, muFrio: 0.62, muPassado: 0.50 } } },
    pzero_335: { nome: 'Pirelli PZero 335 (fabrica 458)', preco: 0, precoUsado: 0,
                 efeito: { mu: 1.424, slip_pico: 0.12,
                           pneuJanela: { tFrio: 35, tIdeal: 95, tLimite: 145, tPassado: 230, muFrio: 0.80, muPassado: 0.62 } } },
  },
  acessorio: {
    shift_light_z06: { nome: 'Shift light de HUD · 10 LEDs', preco: 0, precoUsado: 0,
                       efeito: { shiftLight: { leds: 10, buzzer: false, delta: false } } },
    shift_light_pro: { nome: 'Shift light de corrida · 15 LEDs + buzzer + delta', preco: 1450, precoUsado: 940,
                       efeito: { shiftLight: { leds: 15, buzzer: true, delta: true } } },
  },
};
export default CATALOGOS;
