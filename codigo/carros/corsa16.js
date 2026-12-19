// Chevrolet Corsa 1.6 8v (Corsa B, GM 4200, 1998) — modelo 3D do Sketchfab (CC-BY, models/sketchfab/CREDITOS.md).
// UM CARRO = UM ARQUIVO. Ordem do dono (18/11/26): "para todos os carros buscar os dados reais".
// Ficha e cambio: fontes abaixo. Curva: FORMA ESTIMADA a partir dos 3 pontos reais de fábrica
// (pico de torque 127 Nm @ 2.800 · potencia 92 cv @ 5.600 · corte 6.000) — marcada como estimada
// ate a bancada medir. Nao inventamos numero: os pontos que existem sao de fonte, o miolo e derivado.
export default {
  id: 'corsa16',
  nome: "Chevrolet Corsa 1.6 8v",
  tracao: 'dianteira',
  massa: 980, dist_peso: 0.62, roda: 0.29, h_cg: 0.52, entre_eixos: 2.44,
  corte: 6000, idle: 900,
  // Cambio F17 WR (M26) — relacoes de fabrica GM: 3,727 / 1,960 / 1,323 / 0,946 / 0,756, final 4,188
  marchas: [3.727, 1.960, 1.323, 0.946, 0.756], final: 4.188,
  // curva [rpm, Nm] — ancora real: 127 Nm @ 2.800 e 92 cv (67,7 kW) @ 5.600 => 115 Nm no pico de potencia
  curva: [[900, 82], [1400, 100], [1900, 112], [2400, 122], [2800, 127], [3400, 126],
          [4000, 124], [4600, 120], [5200, 117], [5600, 115], [6000, 104]],
  I_motor: 0.16, I_roda: 1.9,
  Tcap_max: 200,
  mu: 1.00, slip_pico: 0.12, mu_liso: 0.80,
  cd: 0.32, area: 1.90,
  awd: false,
  pecas: {},
  modos: { automatico: true, manualH: true, borboleta: false, revMatch: false },
  // VÃO DO MOTOR — número do PALCO (vaos-motor.js, 21/11 12:15), não meu:
  // x 0,65 = 0,40 m atrás do eixo dianteiro (janela 0,30-0,50) · dAxle 0,40 · dentro:true ·
  // 6/6 folgas por raycast, a mais apertada 0,043 m. Referencial: grupo do carro, frente = +X.
  vaoMotor: { x: 0.65, y: 0.52, z: 0.0, ang: 0.0, esc: 0.9 },
  carro3d: "corsa-b",
  comprimento: 3.73,
  ano: "1998",
  geracao: "Corsa B 3 portas (GM 4200)",
  curvaEstimada: true,
  fonte: "General Motors - ficha do Corsa 1.6 8v (Familia I, GM 4200, 1998-2002): 1.598 cm3, I4 8v OHV, " +
         "aspirado, injecao multiponto, 92 cv (67,7 kW) @ 5.600 rpm, 127 Nm (13 kgfm) @ 2.800 rpm, " +
         "compressao 9,5:1, 975-994 kg, cambio F17 WR 3,727/1,960/1,323/0,946/0,756 com final 4,188, " +
         "tracao dianteira, 0-100 km/h 9,9-12,5 s, maxima 177-179 km/h. " +
         "Fontes: guiacarros.com.br/ficha-carro/chevrolet-corsa-wind-16-2000, auto-data.net (Corsa Hatch GM 4200 1.6 92 Hp), " +
         "vehiclespecs.io, e tabela de cambio F17 WR (GM) em vxoc.org.uk. " +
         "Curva de torque: ESTIMADA pela forma tipica de 8v OHV ancorada nos tres pontos reais acima.",
};
