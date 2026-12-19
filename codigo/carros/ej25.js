// Subaru Impreza EJ25 (GC8, familia 22B) - corpo modelado EM CODIGO (carrocerias-ej25.js).
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: 'ej25',
  nome: "Subaru Impreza EJ25",
  tracao: 'integral',
  massa: 1270, dist_peso: 0.58, roda: 0.31, h_cg: 0.47, entre_eixos: 2.52,
  corte: 7000, idle: 850,
  marchas: [3.545, 2.111, 1.448, 1.088, 0.825], final: 4.444,
  curva: [[1300, 150], [1850, 215], [2400, 300], [2950, 355], [3200, 363], [3500, 361], [4100, 352], [4650, 342], [5200, 333], [5750, 327], [6000, 328], [6300, 300], [7000, 265]],
  I_motor: 0.18, I_roda: 2.4,
  Tcap_max: 400,
  mu: 1.05, slip_pico: 0.12, mu_liso: 0.78,
  cd: 0.33, area: 2.05,
  awd: true,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  carro3d: "codigo:ej25",
  comprimento: 4.35,
  ano: "1998",
  geracao: "Impreza 22B STi (GC8E2SD)",
  fonte: "Fuji Heavy Industries - ficha do Impreza 22B STi (GC8E2SD, 1998): EJ22 turbo 2.212 cm3, 280 cv @ 6.000 rpm, 363 Nm @ 3.200 rpm, 1.270 kg, cambio 5 marchas 3,545/2,111/1,448/1,088/0,825, relacao final 4,444, tracao integral, Cd 0,33 / area frontal 2,05 m2; curva de torque: forma MEDIDA em banco (curvas.json), 13 pontos, pico 363 Nm",
};
