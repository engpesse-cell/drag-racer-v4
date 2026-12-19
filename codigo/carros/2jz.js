// Supra A80 - GLB do disco: models/supra/scene.gltf (CC-BY-4.0, Black Snow, Sketchfab).
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: '2jz',
  nome: "Toyota Supra 2JZ-GTE",
  tracao: 'traseiro',
  massa: 1550, dist_peso: 0.52, roda: 0.33, h_cg: 0.47, entre_eixos: 2.55,
  corte: 7000, idle: 800,
  marchas: [3.827, 2.36, 1.685, 1.312, 1, 0.793], final: 3.133,
  curva: [[1300, 182.2], [1850, 261.2], [2400, 364.5], [2950, 431.3], [3200, 441], [3500, 441], [4100, 427.6], [4650, 415.5], [5200, 404.6], [5750, 397.3], [6000, 398.5], [6300, 364.5], [7000, 321.9]],
  I_motor: 0.22, I_roda: 2.4,
  Tcap_max: 520,
  mu: 1.02, slip_pico: 0.12, mu_liso: 0.82,
  cd: 0.31, area: 1.98,
  awd: false,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  carro3d: "/models/supra/scene.gltf",
  comprimento: 4.51,
  ano: "1993-2002",
  geracao: "Supra A80 (2JZ-GTE)",
  fonte: "Toyota - ficha da Supra A80 2JZ-GTE (1993-2002): 2.997 cm3 I6 biturbo, 280 cv @ 5.600 rpm (JDM, limitador), 441 Nm @ 3.600 rpm, 1.550 kg, Getrag V160 6 marchas 3,827/2,360/1,685/1,312/1,000/0,793, final 3,133, Cd 0,31 / area 1,98 m2. Curva: forma medida ej25 (turbo) escalada ao pico real.",
};
