(() => {
  'use strict';

  // O motor pode escutar estes eventos ou substituir os métodos de ARRANCADA_ACOES.
  // Valores extras de hub entram por tela(nome, dados). O snapshot de pista é independente.
  const recebe = {};
  const api = {};
  for (const nome of ['tela', 'estado', 'arvore', 'resultado', 'mensagem', 'carteira', 'multiplayer', 'dealer', 'garagem', 'staging']) {
    api[nome] = (...args) => recebe[nome]?.(...args);
  }
  Object.defineProperty(api, 'conectar', {
    value(handlers) { Object.assign(recebe, handlers); }
  });

  const acoes = {};
  for (const nome of ['largar', 'gas', 'marcha', 'nitro', 'pausar', 'escolherCarro',
    'comprarPeca', 'instalarPeca', 'trocarTela', 'criarSala', 'entrarSala', 'pronto', 'revanche',
    'comprarCarro', 'trocarCarro', 'pintarCarro', 'irParaFaixa', 'burnout', 'rolar']) {
    acoes[nome] = (...args) => window.dispatchEvent(new CustomEvent('arrancada:acao', {
      detail: { nome, args }
    }));
  }
  window.ARRANCADA_UI = api;
  window.ARRANCADA_ACOES = acoes;

  // Recorte estático do catálogo local para servir a pasta isoladamente por HTTP.
  // Fontes: carros.json, carros/<id>.js e pecas/catalogos.js. A rodada 2
  // publica as leituras de comparação e a ficha de referência do LS7.
  const carros = [
    {"id":"corsa16","nome":"Chevrolet Corsa 1.6 8v","motor":"corsa16","temCarro":true,"potCv":92,"potHp":91,"tqNm":127,"ficha":"1.6 8v · 92 cv @ 5.600 · 127 Nm @ 2.800 · 980 kg · F17 WR final 4,188","tracao":"dianteira","fonte":"ficha GM 1998 · cambio F17 WR (GM) · curva estimada"},
    {"id":"civic","nome":"Honda Civic Si","motor":"civic","temCarro":false,"potCv":176,"potHp":176,"tqNm":174},
    {"id":"ej25","nome":"Subaru Impreza WRX STi GC8","motor":"ej25","temCarro":true,"potHp":276,"tqNm":363,"ficha":"EJ25 turbo · 1.270 kg · 5MT final 4,444 · AWD","tracao":"integral"},
    {"id":"vr6","nome":"Golf VR6 2.8","motor":"vr6","temCarro":false,"potHp":217,"tqNm":327},
    {"id":"kohler","nome":"Kart Kohler CH750","motor":"kohler","temCarro":false,"potHp":19,"tqNm":43},
    {"id":"opala","nome":"Chevrolet Opala 3.8","motor":"opala","temCarro":false,"potHp":207,"tqNm":312},
    {"id":"trx","nome":"Honda TRX520 Quad","motor":"trx","temCarro":false},
    {"id":"shovel","nome":"Harley Shovelhead","motor":"shovel","temCarro":false,"potHp":67,"tqNm":112},
    {"id":"busa","nome":"Suzuki Hayabusa","motor":"busa","temCarro":false,"potHp":252,"tqNm":190},
    {"id":"bmw","nome":"BMW E36 M52B28","motor":"bmw","temCarro":true,"ficha":"M52B28 2.8 I6 · 193 cv · 280 Nm · manual 5 marchas","tracao":"traseiro"},
    {"id":"audi","nome":"Audi Quattro B2","motor":"audi","temCarro":true,"ficha":"WR 2.1 I5 turbo · 200 cv · 285 Nm · 5 marchas · integral","tracao":"integral"},
    {"id":"c10","nome":"Chevy C10 454","motor":"c10","temCarro":false},
    {"id":"ls","nome":"Corvette C5 LS1","motor":"ls","temCarro":true,"ficha":"LS1 5.7 V8 · 350 hp · 475 Nm · T-56 6 marchas","tracao":"traseiro"},
    {"id":"2jz","nome":"Toyota Supra 2JZ-GTE","motor":"2jz","temCarro":true,"ficha":"2JZ-GTE 3.0 biturbo · 280 cv · 441 Nm · V160 6 marchas","tracao":"traseiro"},
    {"id":"ej22b","nome":"Impreza 22B STi","motor":"ej22b","temCarro":true,"potHp":276,"tqNm":363,"ficha":"EJ22 turbo 2.2 · 280 cv · 363 Nm · 5 marchas · integral","tracao":"integral"},
    {"id":"radial5","nome":"Avião Radial 5","motor":"radial5","temCarro":false},
    {"id":"radial9","nome":"Avião Radial 9","motor":"radial9","temCarro":false},
    {"id":"ferrari","nome":"Ferrari 458 Italia","motor":"ferrari","temCarro":true,"ficha":"4.499 cm³ V8, 570 cv, DCT 7 marchas, mu 1,55, Cd 0,33 / 1,95 m²","tracao":"traseiro"},
    {"id":"lfa","nome":"Lexus LFA","motor":"lfa","temCarro":false,"ficha":"4.8 V10 1LR-GUE, 560 cv @ 8.700, 480 Nm, 1.580 kg, 6 marchas ASG, entre-eixos 2,605 m"},
    {"id":"merlin","nome":"P-51 Mustang Merlin","motor":"merlin","temCarro":false},
    {"id":"f1","nome":"Ferrari 412 T2 (F1)","motor":"f1","temCarro":false},
    {"id":"corvette","nome":"Chevrolet Corvette Z06","motor":"ls","motorRotulo":"LS7 7.0 V8","temCarro":true,"ficha":"LS7 7.0 V8 · 505 cv @ 6.300 rpm · TR6060 6 marchas · Final 3,42","tracao":"traseiro","potCv":505,"tqNm":640}
  ];
  const pecas = {
    motor: [
      {"id":"ls7_fabrica","nome":"LS7 7.0 de fabrica","preco":0,"precoUsado":0,"compativeis":["corvette"],"comPeca":"640 Nm @ 3.500 rpm","efeitoMedido":"Pico de torque"},
      {"id":"ls7_cam","nome":"LS7 com comando (cam)","preco":18000,"precoUsado":11000,"compativeis":["corvette"],"comPeca":"655 Nm @ 4.800 rpm","efeitoMedido":"Pico de torque"},
      {"id":"ls7_cam_cab","nome":"LS7 comando + cabecote","preco":42000,"precoUsado":26000,"compativeis":["corvette"],"comPeca":"672 Nm @ 4.800 rpm","efeitoMedido":"Pico de torque · Corte a 7.400 rpm"},
      {"id":"f136_fabrica","nome":"F136 4.5 de fabrica","preco":0,"precoUsado":0,"compativeis":["ferrari"]}
    ],
    cambio: [
      {"id":"tr6060_fabrica","nome":"TR-6060 (6 manual)","preco":0,"precoUsado":0,"compativeis":["corvette"],"comPeca":"2,66 / 1,78 / 1,30 / 1,00 / 0,74 / 0,50","efeitoMedido":"Relações · Final 3,42"},
      {"id":"tr6060_curto","nome":"TR-6060 relacoes curtas","preco":22000,"precoUsado":14000,"compativeis":["corvette"],"comPeca":"2,97 / 1,94 / 1,38 / 1,05 / 0,78 / 0,55","efeitoMedido":"Relações · Final 3,90"},
      {"id":"dct7_fabrica","nome":"7 DCT (dupla embreagem)","preco":0,"precoUsado":0,"compativeis":["ferrari"],"comPeca":"3,08 / 2,19 / 1,63 / 1,29 / 1,04 / 0,84 / 0,69","efeitoMedido":"Relações · Final 5,14"}
    ],
    diferencial: [
      {"id":"final_342","nome":"Final 3,42 (fabrica)","preco":0,"precoUsado":0,"compativeis":["corvette"],"parametro":"Relação final","configuracao":3.42,"comPeca":"3,42","efeitoMedido":"Relação final"},
      {"id":"final_390","nome":"Final 3,90","preco":9000,"precoUsado":5200,"compativeis":["corvette"],"parametro":"Relação final","configuracao":3.9,"comPeca":"3,90","efeitoMedido":"Relação final"},
      {"id":"final_514","nome":"Final 5,14 (fabrica 458)","preco":0,"precoUsado":0,"compativeis":["ferrari"],"parametro":"Relação final","configuracao":5.14,"comPeca":"5,14","efeitoMedido":"Relação final"}
    ],
    embreagem: [
      {"id":"dual_fabrica","nome":"Embreagem de fabrica","preco":0,"precoUsado":0,"compativeis":["corvette","ferrari"],"comPeca":"900 Nm","efeitoMedido":"Capacidade da embreagem"},
      {"id":"dual_reforcada","nome":"Disco reforcado (mais capacidade)","preco":6500,"precoUsado":3800,"compativeis":["corvette"],"comPeca":"1.150 Nm","efeitoMedido":"Capacidade da embreagem"}
    ],
    pneu: [
      {"id":"ps2_325","nome":"Michelin PS2 325 (fabrica)","preco":0,"precoUsado":0,"compativeis":["corvette"],"comPeca":"1,15","efeitoMedido":"Coeficiente de aderência"},
      {"id":"rua_barato","nome":"Pneu de rua barato","preco":2600,"precoUsado":900,"compativeis":["corvette"],"comPeca":"1,42","efeitoMedido":"Coeficiente de aderência"},
      {"id":"slick","nome":"Slick de pista","preco":12000,"precoUsado":6000,"compativeis":["corvette"],"comPeca":"2,15","efeitoMedido":"Coeficiente de aderência"},
      {"id":"pzero_335","nome":"Pirelli PZero 335 (fabrica 458)","preco":0,"precoUsado":0,"compativeis":["ferrari"],"comPeca":"1,424","efeitoMedido":"Coeficiente de aderência"}
    ],
    acessorio: [
      {"id":"shift_light_z06","nome":"Shift light de HUD · 10 LEDs","preco":0,"precoUsado":0,"compativeis":["corvette","ferrari"],"comPeca":"10 LEDs","efeitoMedido":"Indicador de troca"},
      {"id":"shift_light_pro","nome":"Shift light de corrida · 15 LEDs + buzzer + delta","preco":1450,"precoUsado":940,"compativeis":["corvette"],"comPeca":"15 LEDs + buzzer + delta","efeitoMedido":"Indicador de troca"}
    ]
  };
  const fabricantes = { honda:'Honda', volkswagen:'Volkswagen', chevrolet:'Chevrolet' };
  const categorias = { popular:'Popular', esportivo:'Esportivo', super:'Super' };
  const populares = [
    { id:'corsa16', fabricante:'chevrolet', potCv:92, tqNm:127, massa:980, tracao:'FWD', marchas:5, final:4.188, preco:12000, perfil:'hatch' },
    { id:'civic', fabricante:'honda', potCv:176, tqNm:174, massa:1180, tracao:'FWD', marchas:5, final:4.40, preco:12000, perfil:'sedan' },
    { id:'vr6', fabricante:'volkswagen', potCv:217, tqNm:327, massa:1290, tracao:'FWD', marchas:5, final:3.94, preco:16000, perfil:'hatch' },
    { id:'opala', fabricante:'chevrolet', potCv:207, tqNm:312, massa:1390, tracao:'RWD', marchas:4, final:3.54, preco:20000, perfil:'coupe' }
  ].map(c => Object.assign(carros.find(v => v.id === c.id), c, { classe:'C', categoria:'popular' }));
  const chefes = [
    { id:'ferrari', potCv:570, tqNm:540, massa:1485, tracao:'RWD', marchas:7 },
    { id:'corvette', nome:'Corvette Z06', potCv:505, tqNm:640, massa:1421, tracao:'RWD', marchas:6, final:3.42 },
    { id:'lfa', potCv:560, tqNm:480, massa:1580, tracao:'RWD', marchas:6, perfil:'sport' },
    { id:'gtr', nome:'Nissan GT-R R35', potCv:570, tqNm:637, massa:1752, tracao:'AWD', marchas:6, perfil:'sedan' },
    { id:'hellcat', nome:'Dodge Hellcat', potCv:717, tqNm:881, massa:2018, tracao:'RWD', marchas:8, perfil:'coupe' }
  ].map(c => {
    const entrada = carros.find(v => v.id === c.id) || { id:c.id };
    Object.assign(entrada, c, { chefe:true, categoria:'super', classe:'R' });
    if (!carros.includes(entrada)) carros.push(entrada);
    return entrada;
  });

  const acertos = {
    corsa16:{ precos:[3200,2800,2200,4200,1600], cv:106, final:4.19,
      marchas:[3.73,1.96,1.32,.95,.76], curtas:[3.73,2.10,1.42,1.02,.76], capacidade:[180,260] },
    civic:{ precos:[3600,3200,2400,4500,1800], cv:196, final:4.70,
      marchas:[3.27,2.13,1.52,1.15,.92], curtas:[3.27,2.30,1.61,1.20,.92], capacidade:[220,320] },
    vr6:{ precos:[3900,4100,2800,5200,2100], cv:238, final:4.10,
      marchas:[3.30,1.94,1.31,1.03,.84], curtas:[3.30,2.10,1.39,1.07,.84], capacidade:[360,460] },
    opala:{ precos:[3400,3800,2600,4900,1950], cv:232, final:3.90,
      marchas:[3.07,1.68,1.28,1], curtas:[3.07,1.82,1.36,1], capacidade:[345,445] }
  };
  const decimal = n => n.toFixed(2).replace('.', ',');
  const relacoes = valores => valores.map(decimal).join(' / ');
  const pecasPorCarro = Object.fromEntries(populares.map(c => {
    const a = acertos[c.id];
    const opcoes = (slot, nome, preco, repMin, original, upgrade) => {
      const acessorio = slot === 'acessorio';
      const base = { compativeis:[c.id] };
      return [
        { ...base, id:c.id + '_' + slot + '_fabrica', nome:acessorio ? 'Sem shift light' : 'De fábrica',
          preco:0, repMin:0, stage:acessorio ? 'MVP' : 'Stage 0', ...original },
        { ...base, id:c.id + '_' + slot, nome, preco, repMin, stage:acessorio ? 'MVP' : 'Stage 2', ...upgrade }
      ];
    };
    const [pneu, motor, final, cambio, embreagem] = a.precos;
    const par = (efeitoMedido, valores, textos = valores) => valores.map((configuracao, i) =>
      ({ efeitoMedido, configuracao, comPeca:textos[i] }));
    return [c.id, {
      pneu:opcoes('pneu','Slick de pista',pneu,300,
        ...par('μ · 60 pés · Efeito sem medição publicada',[{ mu:1.05, slipPico:.10 },{ mu:1.65, slipPico:.13 }],['1,05','1,65'])),
      motor:opcoes('motor','Comando',motor,900,
        ...par('Potência-alvo no motor · Efeito sem medição publicada',[c.potCv,a.cv],[c.potCv + ' cv',a.cv + ' cv'])),
      diferencial:opcoes('diferencial','Final curto',final,900,
        ...par('Relação final',[c.final,a.final],[decimal(c.final),decimal(a.final)])),
      cambio:opcoes('cambio','Relações curtas',cambio,900,
        ...par('Relações de marcha',[a.marchas,a.curtas],[relacoes(a.marchas),relacoes(a.curtas)])),
      embreagem:opcoes('embreagem','Embreagem reforçada',embreagem,900,
        ...par('Capacidade · Patinagem · Efeito sem medição publicada',a.capacidade,a.capacidade.map(n => n + ' Nm'))),
      acessorio:opcoes('acessorio','Shift light',1450,0,
        ...par('Indicador de troca no HUD',[{ leds:0 },{ leds:6 }],['0 LEDs','6 LEDs']))
    }];
  }));
  for (const porSlot of Object.values(pecasPorCarro)) {
    for (const [slot, itens] of Object.entries(porSlot)) pecas[slot].push(...itens);
  }
  const economia = {
    inicial:15000, primeiraVitoria:5000, repeticao:.25, aposta:[100,5000],
    classes:{ C:{ minRep:0, precos:[12000,28000] }, S:{ minRep:40, precos:[45000,90000] },
      R:{ minRep:120, precos:[150000,320000] } },
    dificuldades:{ stock:{ nome:'Stock', premio:500, rep:100 }, facil:{ nome:'Fácil', premio:800, rep:100 },
      medio:{ nome:'Médio', premio:2000, rep:200 }, dificil:{ nome:'Difícil', premio:4500, rep:300 } }
  };
  window.ARRANCADA_CATALOGO = { fabricantes, categorias, carros, populares, chefes, pecas, pecasPorCarro, economia };
})();
