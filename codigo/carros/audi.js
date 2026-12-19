// Audi Quattro B2 1982 - GLB do disco: models/audi/scene.gltf (CC-BY-NC-SA, OUTPISTON, Sketchfab; jogo privado).
// UM CARRO = UM ARQUIVO. Ficha real com fonte (ordem do dono 17/11: numero sem fonte nao corre).
export default {
  id: 'audi',
  nome: "Audi Quattro B2",
  tracao: 'integral',
  massa: 1290, dist_peso: 0.57, roda: 0.305, h_cg: 0.48, entre_eixos: 2.524,
  corte: 7000, idle: 900,
  marchas: [3.6, 2.13, 1.46, 1.05, 0.85], final: 3.89,
  curva: [[1300, 117.8], [1850, 168.8], [2400, 235.5], [2950, 278.7], [3200, 285], [3500, 285], [4100, 276.4], [4650, 268.5], [5200, 261.4], [5750, 256.7], [6000, 257.5], [6300, 235.5], [7000, 208.1]],
  I_motor: 0.18, I_roda: 2.2,
  Tcap_max: 360,
  mu: 1.0, slip_pico: 0.12, mu_liso: 0.76,
  cd: 0.4, area: 2.0,
  awd: true,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  // MEDIDO (21/11, item 2 do dono: "carga lenta"): aqui apontava para
  // "/models/audi/scene.gltf" — a exportação CRUA do Sketchfab (scene.bin de
  // 2.100.068 B + scene.gltf + textures/ = 3,23 MB) e custava 8.170 ms.
  // Tentei o `audi-sem-rodas.glb` (415 KB) e REPROVEI por medição: o carro
  // apareceu SEM RODAS e em pedaços no print, porque `montarRodas` só liga com
  // `save.rodas === 'original'` e a função `rodaOriginal()` não é chamada por
  // nenhuma tela — logo as rodas paramétricas nunca são montadas e o carro tem
  // de vir COM roda no arquivo. O `.glb` otimizado abaixo tem 1,25 MB, mantém as
  // rodas e troca ~10 requisições (pasta de texturas) por uma só.
  carro3d: "/models/audi-opt.glb",
  comprimento: 4.4,
  ano: "1980-1984",
  geracao: "Quattro (B2, motor WR)",
  fonte: "Audi AG - ficha do Quattro (B2, motor WR, 1980-1984): 2.144 cm3 I5 turbo, 200 cv @ 5.800 rpm, 285 Nm @ 3.500 rpm, 1.290 kg, cambio 5 marchas 3,60/2,13/1,46/1,05/0,85, final 3,89, tracao integral permanente, Cd 0,40 / area 2,00 m2. Curva: forma medida ej25 (turbo) escalada ao pico real.",
};
