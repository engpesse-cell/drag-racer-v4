/* pecas/rodas-catalogo.js — AS TRES FRENTES SEPARADAS: CARROCERIA / ARO / PNEU.
 *
 * Ordem do dono (21/11/26, #versao-motos):
 *   "pneu vai ser item compravel, vai desgastar, upgrade, pneu que dura mais, pneu que
 *    derrapa menos, roda separada, e carroceria separada... posso ter uma Ferrari e comprar
 *    as rodas de uma Porsche pra ela, ou de uma outra Ferrari, ou uma de aluminio forjado"
 *
 * REGRA DESTE ARQUIVO: ARO e PNEU sao itens independentes. Um nao conhece o outro.
 * Quem casa os dois e `cabeNoAro()`; quem casa o conjunto com o carro e `cabeNoCarro()`.
 * A carroceria (corpo.js / carrocerias*.js) continua sendo outro eixo: ela nao sabe qual
 * roda esta calçada, e nao deve saber.
 *
 * FONTE DOS DADOS DE FURACAO (PCD / ET / cubo): bolt-pattern.com (tabela publica) e
 * wheel-size.com (ficha por ano). Estao citados no campo `fonte` de cada item.
 * Medidas de pneu de fabrica: wheel-size.com (largura/aspecto/aro e massa do pneu).
 * `mu` e `vidaKm` sao ESCALA DE JOGO calibrada pela ficha do carro (marcado onde e exemplo).
 *
 * Unidades: polegada para aro/largura de aro, mm para pneu/ET/cubo, metros para raio.
 * Eixo de giro da roda = Z (convencao do resto do jogo).
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ AROS
   * larguraPol = largura do aro em polegada (o "J" da ficha: 10.5J = 10.5)
   * et         = offset em mm (positivo = face de montagem para fora do centro)
   * pcd        = diametro do circulo dos furos, em mm (o "5x114,3" vira 114.3)
   * cubo       = diametro do furo central, em mm
   * massaKg    = massa do aro SOZINHO (sem pneu). Estimado por material/tamanho -> `massaExemplo`
   */
  var AROS = {
    // ---- Ferrari 458 (carro F136 do jogo) — 5x114,3 / cubo 67,1
    ferrari_458_diant: {
      nome: 'Ferrari 458 · 8,5Jx20 ET46 (fabrica)', carro: 'ferrari',
      aroPol: 20, larguraPol: 8.5, et: 46, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'forjado', massaKg: 9.1, massaExemplo: true, preco: 0,
      fonte: 'wheel-size.com 458 Italia 2009-2015: 8.5Jx20 ET46 / bolt-pattern.com: 5/114,3 ET45 F'
    },
    ferrari_458_tras: {
      nome: 'Ferrari 458 · 10,5Jx20 ET58 (fabrica)', carro: 'ferrari',
      aroPol: 20, larguraPol: 10.5, et: 58, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'forjado', massaKg: 10.2, massaExemplo: true, preco: 0,
      fonte: 'wheel-size.com: 10.5Jx20 ET58 / bolt-pattern.com: ET58 traseiro'
    },
    // ---- Porsche 911 (991) — 5x130: NAO casa com Ferrari (e o ponto do jogo)
    porsche_991_tras: {
      nome: 'Porsche 911 991 · 11Jx20 ET57 (fabrica)', carro: 'porsche',
      aroPol: 20, larguraPol: 11.0, et: 57, pcd: 130, furos: 5, cubo: 71.6,
      material: 'forjado', massaKg: 10.8, massaExemplo: true, preco: 9500,
      fonte: 'bolt-pattern.com: PORSCHE 911 (all) 5/130 ET57 cubo 71,6'
    },
    porsche_991_diant: {
      nome: 'Porsche 911 991 · 9Jx20 ET49 (fabrica)', carro: 'porsche',
      aroPol: 20, larguraPol: 9.0, et: 49, pcd: 130, furos: 5, cubo: 71.6,
      material: 'forjado', massaKg: 9.4, massaExemplo: true, preco: 8500,
      fonte: 'bolt-pattern.com: PORSCHE 911 5/130 ET 57 (eixo traseiro c/ ABS); dianteiro referencia de linha'
    },
    // ---- Corvette C5 (LS1) — 5x120,65 / cubo 70,3
    corvette_c5_diant: {
      nome: 'Corvette Z06 (C5) · 9,5Jx17 ET54 (fabrica)', carro: 'corvette',
      aroPol: 17, larguraPol: 9.5, et: 54, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 10.4, massaExemplo: true, preco: 0,
      desenho: 'Z06 · 10 raios finos em 5 pares, prata pintado',
      arquivo: 'aros/corvette_aro_17_dianteiro.glb',
      fonte: 'wheel-size.com/size/chevrolet/corvette/2002 (Z06 17x9.5 ET54) + bolt-pattern.com 5/120,65 cubo 70,3; '
           + 'desenho: brochura C5 2004 (foto do dono, 21/11) — "Z06 ALUMINUM WHEEL", 10 raios'
    },
    corvette_c5_tras: {
      nome: 'Corvette Z06 (C5) · 10,5Jx18 ET58 (fabrica)', carro: 'corvette',
      aroPol: 18, larguraPol: 10.5, et: 58, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 11.2, massaExemplo: true, preco: 0,
      desenho: 'Z06 · 10 raios finos em 5 pares, prata pintado',
      arquivo: 'aros/corvette_aro_18_traseiro.glb',
      fonte: 'wheel-size.com/size/chevrolet/corvette/2002 (Z06 18x10.5 ET58) + bolt-pattern.com 5/120,65 cubo 70,3; '
           + 'desenho: brochura C5 2004 (foto do dono, 21/11)'
    },
    // ---- Corvette C5 2004 — FAMILIA DE FABRICA (brochura C5 2004, foto do dono 21/11)
    //      6 desenhos no ano-modelo: aluminio, magnesio opcional, aluminio polido alto brilho,
    //      Z06 aluminio (10 raios), Comemorativa polido alto brilho, Z06 Comemorativa polido.
    corvette_c5_base_diant: {
      nome: 'Corvette C5 · 8,5Jx17 ET58 (fabrica, cupê/conversível)', carro: 'corvette_c5_base',
      aroPol: 17, larguraPol: 8.5, et: 58, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 10.0, massaExemplo: true, preco: 0,
      desenho: '5 raios largos (wagon wheel), prata',
      fonte: 'wheel-size.com/size/chevrolet/corvette/2002 (base 17x8.5 ET58) + bolt-pattern.com 5/120,65 cubo 70,3; '
           + 'desenho: brochura C5 2004 — "ALUMINUM WHEEL (coupe and convertible)"'
    },
    corvette_c5_base_tras: {
      nome: 'Corvette C5 · 9,5Jx18 ET65 (fabrica, cupê/conversível)', carro: 'corvette_c5_base',
      aroPol: 18, larguraPol: 9.5, et: 65, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 11.0, massaExemplo: true, preco: 0,
      desenho: '5 raios largos (wagon wheel), prata',
      fonte: 'wheel-size.com/size/chevrolet/corvette/2002 (base 18x9.5 ET65) + bolt-pattern.com 5/120,65 cubo 70,3; '
           + 'desenho: brochura C5 2004'
    },
    corvette_z06_polido_diant: {
      nome: 'Corvette Z06 · 9,5Jx17 ET54 POLIDO (Z06 Commemorative 2004)', carro: 'corvette',
      aroPol: 17, larguraPol: 9.5, et: 54, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 10.4, massaExemplo: true, preco: 0,
      desenho: 'Z06 · 10 raios finos, face polida espelhada (edicao comemorativa)',
      arquivo: 'aros/corvette_aro_17_dianteiro_polido.glb',
      fonte: 'mesma malha de fabrica do Z06 (models/aros/corvette_aro_17_dianteiro.glb) com acabamento polido; '
           + 'desenho: brochura C5 2004 — "Z06 COMMEMORATIVE EDITION POLISHED ALUMINUM WHEEL"'
    },
    corvette_z06_polido_tras: {
      nome: 'Corvette Z06 · 10,5Jx18 ET58 POLIDO (Z06 Commemorative 2004)', carro: 'corvette',
      aroPol: 18, larguraPol: 10.5, et: 58, pcd: 120.65, furos: 5, cubo: 70.3,
      material: 'fundido', massaKg: 11.2, massaExemplo: true, preco: 0,
      desenho: 'Z06 · 10 raios finos, face polida espelhada (edicao comemorativa)',
      arquivo: 'aros/corvette_aro_18_traseiro_polido.glb',
      fonte: 'mesma malha de fabrica do Z06 (models/aros/corvette_aro_18_traseiro.glb) com acabamento polido; '
           + 'desenho: brochura C5 2004'
    },
    // ---- BMW E36 — 5x120 / cubo 72,6
    bmw_e36: {
      nome: 'BMW E36 · 7,5Jx17 ET41 (fabrica)', carro: 'bmw',
      aroPol: 17, larguraPol: 7.5, et: 41, pcd: 120, furos: 5, cubo: 72.6,
      material: 'fundido', massaKg: 9.2, massaExemplo: true, preco: 0,
      fonte: 'bolt-pattern.com: BMW 3-series E36 5/120 ET42 cubo 72,6'
    },
    // ---- Subaru Impreza GC8 — 5x100 / cubo 56,1
    subaru_gc8: {
      nome: 'Subaru GC8 · 7Jx16 ET55 (fabrica)', carro: 'impreza',
      aroPol: 16, larguraPol: 7.0, et: 55, pcd: 100, furos: 5, cubo: 56.1,
      material: 'fundido', massaKg: 8.4, massaExemplo: true, preco: 0,
      fonte: 'bolt-pattern.com: SUBARU Impreza 93-16 5/100 ET55 cubo 56,1'
    },
    // ---- Audi Ur-Quattro — 5x112 / cubo 57,1
    audi_ur: {
      nome: 'Audi Ur-Quattro · 8Jx15 ET25 (fabrica)', carro: 'audi',
      aroPol: 15, larguraPol: 8.0, et: 25, pcd: 112, furos: 5, cubo: 57.1,
      material: 'fundido', massaKg: 8.8, massaExemplo: true, preco: 0,
      fonte: 'bolt-pattern.com: AUDI Quattro/Ur-Quattro 5/112 ET25 cubo 57,1'
    },

    // ---- AFTERMARKET: o que se COMPRA (aqui o dono "compra roda de aluminio forjado")
    forjado_20x105: {
      nome: 'Forjado monobloco · 10,5Jx20 ET58 (5x114,3)', carro: null,
      aroPol: 20, larguraPol: 10.5, et: 58, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'forjado', massaKg: 8.9, massaExemplo: true, preco: 14500,
      fonte: 'massa tipica de monobloco forjado 20x10,5 (exemplo); medida casa com Ferrari 458 traseiro'
    },
    fundido_20x105: {
      nome: 'Fundido repintado · 10,5Jx20 ET58 (5x114,3)', carro: null,
      aroPol: 20, larguraPol: 10.5, et: 58, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'aluminio', massaKg: 13.1, massaExemplo: true, preco: 3900,
      fonte: 'massa tipica de fundido 20x10,5 (exemplo)'
    },
    magnesio_20x11: {
      nome: 'Magnesio forjado · 11Jx20 ET58 (5x114,3)', carro: null,
      aroPol: 20, larguraPol: 11.0, et: 58, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'magnesio', massaKg: 7.6, massaExemplo: true, preco: 32000,
      fonte: 'massa tipica de magnesio forjado 20x11 (exemplo); nao roda na rua (vida curta)'
    },
    ferro_20x9: {
      nome: 'Ferro estampado · 9Jx20 ET46 (5x114,3)', carro: null,
      aroPol: 20, larguraPol: 9.0, et: 46, pcd: 114.3, furos: 5, cubo: 67.1,
      material: 'ferro', massaKg: 16.4, massaExemplo: true, preco: 1400,
      fonte: 'massa tipica de ferro estampado 20 (exemplo)'
    }
  };

  /* Massa especifica do material do aro (kg/litro aprox.) — usado para escalar aro fora
   * do tamanho de tabela sem inventar numero: ferro ~7,8 ; alumínio ~2,7 ; magnésio ~1,8. */
  var DENSIDADE = { ferro: 7.8, alumínio: 2.7, fundido: 2.7, forjado: 2.7, magnesio: 1.8 };

  /* ------------------------------------------------------------------ PNEUS
   * largura/aspecto/aro na mesma notacao da ficha (295/35R20).
   * utqg  = treadwear (quanto MAIOR, mais dura e mais longa a vida — menos aderencia)
   * mu    = aderencia seca em ESCALA DO JOGO (carro de fabrica = 1,05-1,15)
   * vidaKm= km ate chegar a 0% (novo -> careca). Calibrado pela dureza (utqg).
   * massaKg = massa do pneu (fonte: wheel-size.com quando existir)
   */
  var PNEUS = {
    // Ferrari 458 de fabrica
    '235_35_20': {
      nome: '235/35 R20 de fabrica (P Zero)', largura: 235, aspecto: 35, aro: 20,
      composto: 'esportivo', utqg: 220, mu: 1.15, vidaKm: 26000, massaKg: 10.5, preco: 0,
      fonte: 'wheel-size.com 458: 235/35ZR20, pneu 10,5 kg'
    },
    '295_35_20': {
      nome: '295/35 R20 de fabrica (P Zero)', largura: 295, aspecto: 35, aro: 20,
      composto: 'esportivo', utqg: 220, mu: 1.15, vidaKm: 22000, massaKg: 14.0, preco: 0,
      fonte: 'wheel-size.com 458: 295/35ZR20, pneu 14,0 kg'
    },
    // Corvette C5
    '245_45_17': {
      nome: '245/45 R17 de fabrica', largura: 245, aspecto: 45, aro: 17,
      composto: 'rua', utqg: 300, mu: 1.05, vidaKm: 38000, massaKg: 11.3, preco: 0,
      fonte: 'medida de fabrica C5 (ficha do carro no jogo); massa estimada'
    },
    '275_40_17': {
      nome: '275/40 R17 de fabrica', largura: 275, aspecto: 40, aro: 17,
      composto: 'rua', utqg: 300, mu: 1.05, vidaKm: 34000, massaKg: 12.6, preco: 0,
      fonte: 'medida de fabrica C5 (ficha do carro no jogo); massa estimada'
    },
    '275_40_18': {
      nome: '275/40 R18 de fabrica (C5 base, traseiro)', largura: 275, aspecto: 40, aro: 18,
      composto: 'rua', utqg: 300, mu: 1.05, vidaKm: 34000, massaKg: 13.0, preco: 0,
      fonte: 'https://www.wheel-size.com/size/chevrolet/corvette/2002/ ; massa estimada'
    },
    // Corvette Z06 (C5) — pneu escalonado de fabrica; fonte: wheel-size.com/corvette/2002
    '265_40_17': {
      nome: '265/40 R17 de fabrica (Z06, dianteiro)', largura: 265, aspecto: 40, aro: 17,
      composto: 'esportivo', utqg: 220, mu: 1.12, vidaKm: 30000, massaKg: 11.5, preco: 0,
      fonte: 'https://www.wheel-size.com/size/chevrolet/corvette/2002/ ; massa estimada'
    },
    '295_35_18': {
      nome: '295/35 R18 de fabrica (Z06, traseiro)', largura: 295, aspecto: 35, aro: 18,
      composto: 'esportivo', utqg: 220, mu: 1.12, vidaKm: 26000, massaKg: 13.5, preco: 0,
      fonte: 'https://www.wheel-size.com/size/chevrolet/corvette/2002/ ; massa estimada'
    },
    // BMW / Subaru / Audi
    '225_45_17': {
      nome: '225/45 R17 de fabrica', largura: 225, aspecto: 45, aro: 17,
      composto: 'rua', utqg: 320, mu: 1.00, vidaKm: 40000, massaKg: 10.2, preco: 0,
      fonte: 'medida de fabrica E36 (7,5Jx17); massa estimada'
    },
    '205_50_16': {
      nome: '205/50 R16 de fabrica', largura: 205, aspecto: 50, aro: 16,
      composto: 'rua', utqg: 340, mu: 1.00, vidaKm: 42000, massaKg: 9.4, preco: 0,
      fonte: 'medida de fabrica GC8 (7Jx16); massa estimada'
    },
    '205_55_15': {
      nome: '205/55 R15 de fabrica', largura: 205, aspecto: 55, aro: 15,
      composto: 'rua', utqg: 360, mu: 0.98, vidaKm: 44000, massaKg: 9.6, preco: 0,
      fonte: 'medida de fabrica Ur-Quattro (8Jx15); massa estimada'
    },

    // ---- COMPRA: o eixo "dura mais x derrapa menos"
    rua_economico: {
      nome: 'Rua economico 295/35 R20', largura: 295, aspecto: 35, aro: 20,
      composto: 'duro', utqg: 520, mu: 0.92, vidaKm: 55000, massaKg: 15.2, preco: 1900,
      fonte: 'utqg 520 = composto duro (faixa de pneu de longa vida); mu e vida em escala de jogo'
    },
    esportivo_rua: {
      nome: 'Esportivo de rua 295/35 R20', largura: 295, aspecto: 35, aro: 20,
      composto: 'esportivo', utqg: 220, mu: 1.15, vidaKm: 24000, massaKg: 14.0, preco: 5200,
      fonte: 'utqg 220 = faixa P Zero / PS2'
    },
    semi_slick: {
      nome: 'Semi slick 295/30 R20 (Cup 2)', largura: 295, aspecto: 30, aro: 20,
      composto: 'semi', utqg: 180, mu: 1.45, vidaKm: 11000, massaKg: 13.1, preco: 9800,
      fonte: 'utqg 180 = faixa Pilot Sport Cup 2'
    },
    pista_r888: {
      nome: 'Pista 295/30 R20 (R888R)', largura: 295, aspecto: 30, aro: 20,
      composto: 'pista', utqg: 100, mu: 1.62, vidaKm: 6500, massaKg: 12.8, preco: 12400,
      fonte: 'utqg 100 = faixa Toyo R888R'
    },
    slick: {
      nome: 'Slick de pista 305/30 R20', largura: 305, aspecto: 30, aro: 20,
      composto: 'slick', utqg: 0, mu: 2.05, vidaKm: 3000, massaKg: 12.2, preco: 15900,
      fonte: 'slick sem treadwear; so seco'
    }
  };

  /* ------------------------------------------------------------------ FURACAO DO CARRO
   * Dado de fabrica (fonte acima). `folgaEt` = quantos mm de ET o carro aceita sem
   * raspar (estimativa conservadora de montagem: +-10 mm; fora disso exige spacer).
   */
  var CARROS = {
    ferrari:  { nome: 'Ferrari 458 (F136)', pcd: 114.3, cubo: 67.1, furos: 5, folgaEt: 10,
                etRefDi: 46, etRefTras: 58, distPesoTras: 0.58, raioRef: 0.35725, I_rodaRef: 2.6,
                fabrica: { di: { aro: 'ferrari_458_diant', pneu: '235_35_20' }, te: { aro: 'ferrari_458_tras', pneu: '295_35_20' } },
                fonte: 'bolt-pattern.com + wheel-size.com: 5/114,3, cubo 67,1, ET46 diant / ET58 tras' },
    corvette_c5_base: { nome: 'Corvette C5 (cupê/conversível, LS1 350cv)', pcd: 120.65, cubo: 70.3, furos: 5, folgaEt: 10,
                etRefDi: 58, etRefTras: 65, distPesoTras: 0.52, raioRef: 0.3302, I_rodaRef: 2.5,
                fabrica: { di: { aro: 'corvette_c5_base_diant', pneu: '245_45_17' }, te: { aro: 'corvette_c5_base_tras', pneu: '275_40_18' } },
                fonte: 'wheel-size.com/size/chevrolet/corvette/2002/ (base 17x8.5 ET58 / 18x9.5 ET65, 245/45R17 + 275/40R18)' },
    corvette: { nome: 'Corvette Z06 (C5, LS6 405cv)', pcd: 120.65, cubo: 70.3, furos: 5, folgaEt: 10,
                etRefDi: 54, etRefTras: 58, distPesoTras: 0.5, raioRef: 0.3219, I_rodaRef: 2.5,
                fabrica: { di: { aro: 'corvette_c5_diant', pneu: '265_40_17' }, te: { aro: 'corvette_c5_tras', pneu: '295_35_18' } },
                fonte: 'wheel-size.com/corvette/2002: Z06 17x9.5 ET54 / 18x10.5 ET58, 265/40R17 / 295/35R18; bolt-pattern.com 5/120,65 cubo 70,3' },
    bmw:      { nome: 'BMW E36 (M52B28)', pcd: 120, cubo: 72.6, furos: 5, folgaEt: 10,
                etRefDi: 41, etRefTras: 41, distPesoTras: 0.49, raioRef: 0.31715, I_rodaRef: 2.3,
                fabrica: { di: { aro: 'bmw_e36', pneu: '225_45_17' }, te: { aro: 'bmw_e36', pneu: '225_45_17' } },
                fonte: 'bolt-pattern.com: 5/120 cubo 72,6 ET42' },
    impreza:  { nome: 'Subaru GC8 (EJ25)', pcd: 100, cubo: 56.1, furos: 5, folgaEt: 10,
                etRefDi: 55, etRefTras: 53, distPesoTras: 0.42, raioRef: 0.3102, I_rodaRef: 2.4,
                fabrica: { di: { aro: 'subaru_gc8', pneu: '205_50_16' }, te: { aro: 'subaru_gc8', pneu: '205_50_16' } },
                fonte: 'bolt-pattern.com: 5/100 cubo 56,1 ET55 (STI ET53)' },
    audi:     { nome: 'Audi Ur-Quattro (B2)', pcd: 112, cubo: 57.1, furos: 5, folgaEt: 10,
                etRefDi: 25, etRefTras: 25, distPesoTras: 0.43, raioRef: 0.30325, I_rodaRef: 2.2,
                fabrica: { di: { aro: 'audi_ur', pneu: '205_55_15' }, te: { aro: 'audi_ur', pneu: '205_55_15' } },
                fonte: 'bolt-pattern.com: 5/112 cubo 57,1 ET25' }
  };

  /* Massa de roda de referencia (kg) usada na escala do I_roda: pneu+aro de 17,5 kg.
   * Peca de fabrica -> fator 1,0 -> o I do carro nao muda. */
  var MASSA_RODA_REF = 17.5;

  /* Janela de largura de pneu por largura de aro (ETRTO/uso de oficina: 8J aceita 225-255).
   * Impede a combinacao absurda "aro 6J com pneu 325". */
  var JANELA = {
    6.0: [175, 205], 6.5: [185, 215], 7.0: [195, 225], 7.5: [205, 235],
    8.0: [215, 245], 8.5: [225, 255], 9.0: [235, 265], 9.5: [245, 275],
    10.0: [255, 285], 10.5: [265, 295], 11.0: [275, 305], 11.5: [285, 315],
    12.0: [295, 325]
  };

  /* ------------------------------------------------------------------ MEDIDAS */
  // 295/35 R20 -> raio externo 0,35725 m (aro/2 + flanco)
  function medidas(aro, pneu) {
    var aroPol = aro && aro.aroPol !== undefined ? aro.aroPol : (pneu ? pneu.aro : 0);
    var larguraMm = pneu.largura;
    var aspecto = (pneu.aspecto || 0) / 100;
    var raioAro = (aroPol * 25.4) / 2000;              // metros
    var alturaFlanco = (larguraMm * aspecto) / 1000;   // metros
    var raioExterno = raioAro + alturaFlanco;
    return {
      raioAro: raioAro,
      alturaFlanco: alturaFlanco,
      raio: raioExterno,
      largura: larguraMm / 1000,
      aroPol: aroPol,
      diametroMm: +(raioExterno * 2000).toFixed(1),
      nome: larguraMm + '/' + pneu.aspecto + ' R' + aroPol
    };
  }

  /* ------------------------------------------------------------------ CABE? */
  // 1) pneu dentro da janela do aro
  function cabeNoAro(aro, pneu) {
    var jan = JANELA[aro.larguraPol];
    if (!jan) return { ok: false, motivo: 'aro ' + aro.larguraPol + 'J sem tabela de janela' };
    if (pneu.aro !== aro.aroPol)
      return { ok: false, motivo: 'pneu R' + pneu.aro + ' nao veste aro R' + aro.aroPol };
    if (pneu.largura < jan[0] || pneu.largura > jan[1])
      return { ok: false, motivo: 'pneu ' + pneu.largura + ' fora da janela ' + jan[0] + '-' + jan[1] + ' do aro ' + aro.larguraPol + 'J' };
    return { ok: true, motivo: 'ok', janela: jan };
  }

  // 2) aro no carro: furo (PCD/cubo) + ET. eixo = 'di' | 'te' (padrao 'te')
  // adaptadorMm > 0 = spacer adaptador de furo (muda o ET efetivo para MENOS)
  // ESTADOS: 'ok' entra limpo · 'aviso' entra mas raspa/fica para fora · 'bloqueado' nao entra
  function cabeNoCarro(aro, idCarro, adaptadorMm, eixo) {
    var c = CARROS[idCarro];
    if (!c) return { ok: false, estado: 'bloqueado', motivo: 'carro ' + idCarro + ' sem ficha de furacao' };
    var ad = adaptadorMm || 0;
    var etRef = (eixo === 'di') ? c.etRefDi : c.etRefTras;
    var mesmoFuro = aro.pcd === c.pcd && aro.furos === c.furos;
    var cuboOk = aro.cubo >= c.cubo - 0.1;             // furo do aro >= cubo do carro (senao anel)
    var etEfetivo = +(aro.et - ad).toFixed(1);
    var desvio = +(etEfetivo - etRef).toFixed(1);

    if (!mesmoFuro && ad === 0)
      return {
        ok: false, estado: 'bloqueado',
        motivo: 'furo ' + aro.furos + 'x' + aro.pcd + ' x carro ' + c.furos + 'x' + c.pcd +
          ' — precisa adaptador de furo', precisaAdaptador: true, etEfetivo: etEfetivo
      };
    if (!cuboOk && ad === 0)
      return { ok: false, estado: 'bloqueado', motivo: 'cubo do aro ' + aro.cubo + ' mm menor que o do carro ' + c.cubo + ' mm — precisa anel de centragem', precisaAnel: true };
    if (Math.abs(desvio) > c.folgaEt)
      return {
        ok: true, estado: 'aviso', raspa: true, etEfetivo: etEfetivo, desvio: desvio, adaptadorMm: ad,
        motivo: 'entra, mas ET ' + etEfetivo + ' x referencia ' + etRef + ': roda ' +
          Math.abs(desvio) + ' mm ' + (desvio < 0 ? 'para fora (raspa no para-lama)' : 'para dentro (raspa na suspensao)')
      };
    return { ok: true, estado: 'ok', motivo: mesmoFuro ? 'furo casa' : 'furo adaptado', etEfetivo: etEfetivo, desvio: desvio, adaptadorMm: ad };
  }

  /* ------------------------------------------------------------------ NUMEROS QUE A FISICA LE
   * conjunto = { di:{aro,pneu,condicao}, te:{aro,pneu,condicao} }
   * (aceita tambem o formato antigo numeros(idCarro, aro, pneu, cond) = um eixo so, usado nos dois)
   *
   * Devolve o que o carro precisa: raio efetivo (eixo motriz), massa de roda, delta de massa,
   * inercia e mu ponderado pelo peso do eixo. `I_roda` e ESCALA DO JOGO: peca de fabrica
   * devolve EXATAMENTE o I do carro (fator 1,0) — senao mexe em numero de carro que ninguem tocou.
   */
  /* Massa das 4 rodas de FABRICA do carro (aro+pneu), tirada do proprio catalogo. */
  function massaDoJogoDeFabrica(car) {
    var f = car && car.fabrica;
    if (!f) return MASSA_RODA_REF * 4;
    var aDi = AROS[f.di.aro], pDi = PNEUS[f.di.pneu], aTe = AROS[f.te.aro], pTe = PNEUS[f.te.pneu];
    if (!aDi || !pDi || !aTe || !pTe) return MASSA_RODA_REF * 4;
    return 2 * (aDi.massaKg + pDi.massaKg) + 2 * (aTe.massaKg + pTe.massaKg);
  }

  /* Media de massa e de raio das rodas de fabrica — referencia para o fator de inercia. */
  function mediasDeFabrica(car) {
    var f = car && car.fabrica;
    var fallback = { massaMedia: MASSA_RODA_REF, raioMedio: (car && car.raioRef) || 0.32 };
    if (!f) return fallback;
    var aDi = AROS[f.di.aro], pDi = PNEUS[f.di.pneu], aTe = AROS[f.te.aro], pTe = PNEUS[f.te.pneu];
    if (!aDi || !pDi || !aTe || !pTe) return fallback;
    var mDi = aDi.massaKg + pDi.massaKg, mTe = aTe.massaKg + pTe.massaKg;
    var rDi = medidas(aDi, pDi).raio, rTe = medidas(aTe, pTe).raio;
    return { massaMedia: (mDi + mTe) / 2, raioMedio: (rDi + rTe) / 2 };
  }

  function numeros(idCarro, a, b, c) {
    var car = CARROS[idCarro] || { raioRef: 0.32, I_rodaRef: 2.5, distPesoTras: 0.5 };
    var conjunto;
    if (a && a.di && a.te) conjunto = a;
    else conjunto = { di: { aro: a, pneu: b, condicao: c }, te: { aro: a, pneu: b, condicao: c } };

    function eixoDe(e) {
      var cond = e.condicao === undefined ? 1 : Math.max(0, Math.min(1, e.condicao));
      var m = medidas(e.aro, e.pneu);
      var massa = (e.aro.massaKg || 10) + (e.pneu.massaKg || e.pneu.largura * 0.042);
      return { m: m, massa: massa, mu: +(e.pneu.mu * (0.75 + 0.25 * cond)).toFixed(3) };
    }
    var di = eixoDe(conjunto.di), te = eixoDe(conjunto.te);

    var massaQuatro = di.massa * 2 + te.massa * 2;
    // Delta CONTRA O JOGO DE FABRICA do carro — a massa da ficha ja inclui as rodas de fabrica.
    // Somar o delta inteiro inflava o carro (medido em 21/11: Ferrari 1485 -> 1502,6 kg).
    var massaFabrica = massaDoJogoDeFabrica(car);
    var deltaMassaKg = +(massaQuatro - massaFabrica).toFixed(1);
    // inercia: media das duas rodas, escalada pela massa e raio CONTRA a configuracao de fabrica
    // (peca de fabrica -> fator exatamente 1,0 -> I do carro intacto)
    var massaMedia = (di.massa + te.massa) / 2;
    var raioMedio = (di.m.raio + te.m.raio) / 2;
    var fab = mediasDeFabrica(car);
    var I_roda = +(car.I_rodaRef * (massaMedia / fab.massaMedia) *
                   Math.pow(raioMedio / fab.raioMedio, 2)).toFixed(3);
    // mu ponderado pelo peso de cada eixo (tracao traseira => o eixo de tras manda na largada)
    var wTras = car.distPesoTras === undefined ? 0.5 : car.distPesoTras;
    var mu = +(te.mu * wTras + di.mu * (1 - wTras)).toFixed(3);
    return {
      raio: +te.m.raio.toFixed(5),            // eixo motriz manda na relacao
      raioDianteiro: +di.m.raio.toFixed(5),
      raioMm: te.m.diametroMm,
      medidaDi: di.m.nome, medidaTras: te.m.nome,
      massaRodaKg: +massaMedia.toFixed(1),
      massaQuatroKg: +massaQuatro.toFixed(1),
      deltaMassaKg: deltaMassaKg,
      I_roda: I_roda,
      mu: mu, muDianteiro: di.mu,
      mu_liso: +(mu * 0.78).toFixed(3),
      desvioRaio: +((te.m.raio / car.raioRef - 1) * 100).toFixed(2)   // % vs fabrica (eixo motriz)
    };
  }

  /* ------------------------------------------------------------------ DESGASTE
   * estilo: 0,7 = civil (cruzeiro) · 1,0 = misto · 1,6 = arrancada/queimada de pneu
   * Cada pneu tem vidaKm propria: duro (utqg 520) dura 55.000 km; R888R dura 6.500.
   */
  function desgasta(pneu, km, estilo) {
    var e = estilo === undefined ? 1.0 : estilo;
    var perda = (km / pneu.vidaKm) * e;                // fracao de vida consumida
    return +Math.max(0, 1 - perda).toFixed(3);
  }

  function custoPorKm(pneu) {
    return pneu.preco ? +((pneu.preco) / (pneu.vidaKm || 1)).toFixed(3) : null; // null = pneu veio com o carro
  }

  function custoJogo(aro, pneu) {
    return (aro.preco || 0) + (pneu.preco || 0);
  }

  var API = {
    AROS: AROS, PNEUS: PNEUS, CARROS: CARROS, JANELA: JANELA, DENSIDADE: DENSIDADE,
    medidas: medidas, cabeNoAro: cabeNoAro, cabeNoCarro: cabeNoCarro,
    numeros: numeros, desgasta: desgasta, custoPorKm: custoPorKm, custoJogo: custoJogo
  };

  root.PecasRodas = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
