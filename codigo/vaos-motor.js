/* =====================================================================
   vaos-motor.js — ONDE O MOTOR MORA EM CADA CORPO (Diretor de Arte)
   v8 (21/11): varredura do cofre do corvette por z (33 pontos × 3 alturas),
   com até 3 hits por raio. Tabela completa (99 pontos, material+distância de
   cada hit) em /root/arrancada/arte/lab/varredura_corvette.json.

   VEREDITO DO CORVETTE: `dentro:false` — COFRE CURTO MEDIDO. Motor 0,530 m,
   maior vão livre no cofre dianteiro 0,268 m (déficit 0,262 m). As janelas com
   livre ≥ 0,56 existem só de z ≥ −0,10 para trás, ou seja DENTRO DA CABINE
   (dAxle ≥ 1,15 m), não no cofre. Pela decisão do regente, o carro da entrega
   é a FERRARI.
   ===================================================================== */
export default {
  // ------------------------------------------------------------------ ENTREGA
  ferrari: {
    x: 0.00, y: 0.52, z: 1.08, ang: 0, esc: 0.90,
    eixoLongo: 'z', frente: '-z', eixoUsado: 'traseiro',
    eixoTraseiro: { z: 1.480, fonte: 'medido-patch-de-contato' },
    eixoDianteiro: { z: -1.133, fonte: 'medido-patch-de-contato' },
    dNose: 3.346, dAxle: 0.40,
    malhaRealMotor: { largura: 0.405, altura: 0.428, comprimento: 0.462,
                      minY: -0.188, maxY: 0.240, tris: 10728, fonte: 'regente-medido-browser' },
    folgas: { frente: 0.342, tras: 0.668, cima: 0.241, baixo: 0.080, esq: 0.686, dir: 0.678 },
    dentro: true, corpo: '/models/ferrari-bom-drc.glb', dims: [2.26, 1.24, 4.53],
    fonte: 'medido', print: '/root/glbshot/xr_ferrari.png',
    nota: 'O CARRO DA ENTREGA. Central-traseiro: 0,40 m à frente do eixo traseiro, ' +
          'atrás da cabine. 6/6 folgas ≥ 0,02, mínima 0,080 (assoalho). Print 12:27:53.'
  },

  // ------------------------------------------------------------------ FECHADO
  corsa16: {
    x: 0.65, y: 0.54, z: 0.00, ang: 0, esc: 0.90,
    eixoLongo: 'x', frente: '+x', eixoUsado: 'dianteiro',
    eixoDianteiro: { x: 1.05, y: 0.29, fonte: 'regente-medido' },
    dNose: 1.081, dAxle: 0.40,
    malhaRealMotor: { largura: 0.340, altura: 0.476, comprimento: 0.212,
                      minY: -0.188, maxY: 0.288, tris: 5432, fonte: 'regente-medido-browser' },
    folgas: { frente: 0.773, tras: 2.382, cima: 0.639, baixo: 0.036, esq: 0.471, dir: 0.471 },
    dentro: true, corpo: 'corsa-b', dims: [3.73, 1.42, 1.73], fonte: 'medido', print: null,
    nota: 'y 0,54 (subiu 20 mm): folga real de baixo 0,036 (era 0,016 com a nominal). ' +
          'dAxle 0,40 inalterado.'
  },

  // ------------------------------------------------------------------ COFRE CURTO MEDIDO
  corvette: {
    x: 0.00, y: 0.6345, z: -0.849, ang: 0, esc: 0.90,
    eixoLongo: 'z', frente: '-z', eixoUsado: 'dianteiro',
    eixoDianteiro: { z: -1.249, y: 0.420, fonte: 'regente-medido-corvette-full' },
    eixoTraseiro: { z: 1.321, y: 0.450, fonte: 'regente-medido-corvette-full' },
    entreEixos: 2.570, dNose: 3.049, dAxle: 0.40,
    malhaRealMotor: { largura: 0.451, altura: 0.471, comprimento: 0.530,
                      minY: -0.197, maxY: 0.274, tris: 10728, fonte: 'regente-medido-browser' },

    inventario: [
      { material: 'pickup',              tris: 6693,  conta: true,  motivo: 'pintura/casco exterior' },
      { material: 'material_0',          tris: 14353, conta: true,  motivo: 'casca exterior secundária' },
      { material: 'RRC5_turbo_matblack', tris: 9618,  conta: false, motivo: 'plástico GLOBAL (bbox do carro inteiro: x −1,016..+1,017 · z −2,18..+2,35) — não serve de filtro espacial' },
      { material: 'RRC5_turbo_black',    tris: 9552,  conta: false, motivo: 'plástico global' },
      { material: 'RRC5_Pflow',          tris: 269,   conta: false, motivo: 'plástico global' },
      { material: 'c5_interior',         tris: 2890,  conta: false, motivo: 'interior' },
      { material: 'pickup_glass',        tris: 151,   conta: false, motivo: 'vidro' },
      { material: 'pickup_glass_int',    tris: 207,   conta: false, motivo: 'vidro interno' }
    ],

    // VARREDURA (x = 0). `livre` = distância até a parede de frente + até a de trás.
    // Motor = 0,530 m; janela aceita = livre ≥ 0,56. Tabela completa no JSON.
    varredura: {
      passoZ: 0.05, faixaZ: [-1.20, 0.40], alturasTestadas: [0.6345, 0.60, 0.56],
      noCofreDianteiro: {   // z em torno de −0,849 (0,40 m atrás do eixo)
        z: -0.849, altura: 0.6345,
        frente: 0.087, tras: 0.181, livre: 0.268, deficit: 0.262,
        paredeFrenteZ: -0.936, paredeTrasZ: -0.668
      },
      melhorPorAltura: {
        '0.6345': { z: 0.20, livre: 0.717, dAxle: 1.45 },
        '0.60':   { z: -0.10, livre: 0.707, dAxle: 1.15 },
        '0.56':   { z: -0.65, livre: 1.238, dAxle: 0.60 }
      },
      janelasComLivroSuficiente: {   // onde livre ≥ 0,56
        '0.6345': ['z 0,20 (uma só)'],
        '0.60':   ['z −0,10 até +0,40 (contínuo)'],
        '0.56':   ['z −0,65 até +0,40 (contínuo)']
      },
      leitura: 'Todas as janelas com livre ≥ 0,56 ficam de z = −0,10 para TRÁS ' +
               '(dAxle ≥ 1,15 m): é a CABINE, não o cofre. No cofre dianteiro o maior ' +
               'livre medido é 0,268 m a 0,6345 — o motor de 0,530 m não entra. ' +
               'A y=0,56 o livre salta para 1,238 porque o raio passa POR BAIXO das ' +
               'paredes do cofre, não porque o cofre abre.'
    },

    folgas: { frente: null, tras: null, cima: null, baixo: 0.020, esq: 0.039, dir: 0.039 },
    dentro: false,
    motivo: 'cofre-curto-medido',
    corpo: '/models/corvette.glb', dims: [2.041, 1.111, 4.549], fonte: 'medido', print: null,
    nota: 'REPROVADO POR MEDIDA, não por falta de dado: comprimento é o eixo que não ' +
          'fecha. Fundo 0,020 ✅ e laterais 0,039 ✅ (o −0,107 era fantasma da caixa ' +
          'nominal). Não gero print: motor em lugar que não cabe é print de fantasia. ' +
          'Para o corvette entrar, ou o motor é outro (comprimento ≤ 0,24 m), ou o vão ' +
          'muda para trás da cabine — e aí ele deixa de ser dianteiro.'
  }
};
