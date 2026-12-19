// Suzuki GSX1300R Hayabusa (3a geracao, 2021+) — UM VEICULO = UM ARQUIVO.
// Motocicleta dentro do MODO CARRO (ordem do dono 21/11/26: "manter o modo carro onde tudo
// ja funciona e levar a hayabusa pra la" — o modo moto feito do zero foi abandonado).
//
// DIFERENCA DE CONCEITO (declarada, nao escondida): no modo carro `dist_peso` e' a fracao
// do peso no eixo motriz e a transferencia longitudinal usa h_cg/entre_eixos (fisica.js:144).
// Numa moto os dois pneus estao na MESMA linha: nao existe eixo nao-motriz carregado.
// Por isso dist_peso = 1,00 — todo o peso alimenta o pneu traseiro, que e' o unico que
// traciona. Com mu 1,35 e h/L = 0,60/1,48 o fator de transferencia da largada vira
// 1/(1 - 1,35*0,60/1,48) = 2,20x, que e' a arrancada de moto: o pneu aceita mais que o
// peso estatico porque o CG alto joga a massa em cima dele.
//
// Malha: /models/hayabusa/scene.gltf (26 mil faces, ja no disco). Malha so' visual —
// quem manda na fisica e' esta ficha.
export default {
  id: 'busa',           // id existente na vitrine (carros.json) -> reaproveita card e motor
  nome: 'Suzuki Hayabusa GSX1300R',
  tipo: 'moto',              // o painel/HUD pode usar isto; a fisica trata igual
  tracao: 'traseiro',
  massa: 264,                // kg em ordem de marcha (ficha Suzuki)
  viaUnica: true,            // moto: pneu motriz carrega o peso todo (ver fisica.js FzEst)
  dist_peso: 0.52,           // 52% do peso no traseiro (ficha); a transferencia soma em cima
  roda: 0.311,               // raio do 190/50ZR17
  h_cg: 0.60,                // altura do centro de gravidade (m, com piloto)
  largadaRev: 7500,          // giro em que o piloto solta a embreagem (embreagem manual)
  entre_eixos: 1.480,
  corte: 11000, idle: 1150,
  // cambio da ficha: 6 marchas, primaria 1,596, final 43/18 => 3,812
  cambioReal: true,          // usa a relacao da ficha (nao a caixa generica do modo carro)
  marchas: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043], final: 3.8119,
  // Curva da ficha Suzuki (picos reais): 150 Nm @ 7.000, 140 kW (190 cv) @ 9.700, corte 11.000.
  // ESTIMADA na forma entre os picos ate' existir curva de bancada — declarado na fonte.
  curva: [[1200, 58], [2000, 95], [3000, 120], [4500, 140], [6000, 148], [7000, 150],
          [8500, 142], [9700, 128], [11000, 108]],
  I_motor: 0.10, I_roda: 0.42,
  Tcap_max: 238,             // embreagem: 1,6x o torque de pico
  mu: 1.35, slip_pico: 0.12, mu_liso: 0.95,
  cd: 1.00, area: 0.36,      // Cd*A = 0,36 (moto + piloto) — bate 299 km/h com 190 cv
  pecas: {},
  modos: { automatico: false, manualH: true, borboleta: false, revMatch: false },
  carro3d: 'hayabusa/scene.gltf',
  // RODAS DA MOTO (21/11): o eixo do rolamento está em X (medido no modelo: dianteira
  // (0, 0.298, 0.741), traseira (0, 0.310, −0.740), pneus de 0,60 e 0,62 m). O traverse
  // genérico de pivô usava Z e ainda pegava `bone_wheel_B_suspension` (bone, raio 0,314)
  // no lugar das rodas: a moto entrava com 1 pivô errado e nenhuma roda girando.
  eixoRoda: 'X',
  // três pivôs, não dois: na traseira o ARO fica em `Wheel_B_pivot` e o PNEU em
  // `Wheel_B_Motion_pivot` (hierarquia medida no gltf: 6→7→8 e 6→10→11→12).
  // Na dianteira os dois estão sob `Wheel_F_pivot`.
  pivosRoda: ['wheel_f_pivot', 'wheel_b_pivot', 'wheel_b_motion_pivot'],
  // raio do pneu traseiro (190/50 R17 → 0,311 m) para todos os pivôs: sem isso o aro
  // traseiro gira com o raio dele (0,235) e o pneu com o dele (0,310).
  raioRoda: 0.311,
  // a moto usa as rodas que o PRÓPRIO modelo tem — nenhuma roda é inventada em cima
  montarRodas: false,
  comprimento: 2.190,
  giro: 0,
  ano: '2021+',
  geracao: 'GSX1300R Hayabusa (3a geracao)',
  fonte: 'Suzuki Motor Corporation — ficha oficial GSX1300R (2021): 1.340 cm3 DOHC 4 cilindros, 140 kW (190 cv) @ 9.700 rpm, 150 Nm @ 7.000 rpm, corte 11.000, 264 kg em ordem de marcha, entre-eixos 1.480 mm, pneu traseiro 190/50ZR17, primaria 1,596, relacao final 43/18, 6 marchas 2,615/1,937/1,526/1,285/1,136/1,043. Curva de torque: forma ESTIMADA entre os picos da ficha (sem curva de bancada ainda).',
};
