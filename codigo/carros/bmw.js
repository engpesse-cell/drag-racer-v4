// BMW E36 328i - GLB do disco: models/bmw/scene.gltf (CC-BY-4.0, Ricy, Sketchfab).
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: 'bmw',
  nome: "BMW E36 M52B28",
  tracao: 'traseiro',
  massa: 1395, dist_peso: 0.51, roda: 0.317, h_cg: 0.5, entre_eixos: 2.7,
  corte: 6500, idle: 800,
  marchas: [4.23, 2.52, 1.66, 1.22, 1], final: 2.93,
  curva: [[1100, 168.3], [1550, 200.4], [2050, 232.1], [2500, 255.1], [3000, 272.5], [3450, 280], [3900, 280], [4400, 274], [4850, 264], [5350, 247.5]],
  I_motor: 0.2, I_roda: 2.3,
  Tcap_max: 420,
  mu: 1.0, slip_pico: 0.12, mu_liso: 0.8,
  cd: 0.31, area: 1.9,
  awd: false,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  carro3d: "/models/bmw/scene.gltf",
  comprimento: 4.43,
  ano: "1995-1998",
  geracao: "E36 328i (M52B28)",
  fonte: "BMW AG - ficha do E36 328i (M52B28, 1995-1998): 2.793 cm3 I6, 193 cv @ 5.300 rpm, 280 Nm @ 3.950 rpm, 1.395 kg, cambio manual Getrag 5 marchas 4,23/2,52/1,66/1,22/1,00, final 2,93, Cd 0,31 / area 1,90 m2. Curva: forma medida vr6 escalada para o pico real (280 Nm).",
};
