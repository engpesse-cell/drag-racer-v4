// Corvette C5 - GLB do disco: models/ls/scene.gltf (CC-BY-4.0, Randomness, Sketchfab).
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: 'ls',
  nome: "Corvette C5 LS1",
  tracao: 'traseiro',
  massa: 1470, dist_peso: 0.5, roda: 0.334, h_cg: 0.46, entre_eixos: 2.655,
  corte: 6200, idle: 800,
  marchas: [2.66, 1.78, 1.3, 1, 0.74, 0.5], final: 3.42,
  curva: [[1200, 350.5], [2000, 417.6], [3000, 456.4], [4000, 475], [4800, 475], [5600, 455.6], [6300, 425.8], [7000, 387]],
  I_motor: 0.25, I_roda: 2.5,
  Tcap_max: 700,
  mu: 1.05, slip_pico: 0.12, mu_liso: 0.88,
  cd: 0.29, area: 1.86,
  awd: false,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  carro3d: "/models/ls/scene.gltf",
  comprimento: 4.56,
  ano: "1997-2004",
  geracao: "C5 (LS1 5.7)",
  fonte: "General Motors - ficha do Corvette C5 (LS1 5.7, 1997-2004): 5.665 cm3 V8, 350 hp @ 5.600 rpm, 475 Nm @ 4.400 rpm, 1.470 kg, Tremec T-56 de 6 marchas 2,66/1,78/1,30/1,00/0,74/0,50, final 3,42, Cd 0,29 / area 1,86 m2. Curva: forma medida do LS7 (curvas.json) escalada para o pico real do LS1 (475 Nm).",
};
