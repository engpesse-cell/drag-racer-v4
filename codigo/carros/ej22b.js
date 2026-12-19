// Impreza 22B STi - GLB do disco: models/impreza/scene.gltf.
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: 'ej22b',
  nome: "Impreza 22B STi",
  tracao: 'integral',
  massa: 1270, dist_peso: 0.58, roda: 0.31, h_cg: 0.47, entre_eixos: 2.52,
  corte: 7000, idle: 850,
  marchas: [3.545, 2.111, 1.448, 1.088, 0.825], final: 4.444,
  curva: [[1300, 227.9], [1850, 268.6], [2400, 304.2], [2950, 363], [3500, 352.6], [4100, 363], [4650, 362.1], [5200, 354.9], [5750, 341.4], [6300, 321.5]],
  I_motor: 0.18, I_roda: 2.4,
  Tcap_max: 400,
  mu: 1.05, slip_pico: 0.12, mu_liso: 0.78,
  cd: 0.33, area: 2.05,
  awd: true,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  carro3d: "/models/impreza/scene.gltf",
  comprimento: 4.35,
  ano: "1998",
  geracao: "Impreza 22B STi (GC8E2SD)",
  fonte: "Fuji Heavy Industries - ficha do Impreza 22B STi (1998): 280 cv @ 6.000, 363 Nm @ 3.200, 1.270 kg, final 4,444, integral. Curva: forma medida (curvas.json) escalada SO para o pico real de 363 Nm @ 3.200 (o shape medido vinha com pico 255,6).",
};
