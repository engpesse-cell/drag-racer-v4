(() => {
  'use strict';

  // O motor pode escutar estes eventos ou substituir os métodos de ARRANCADA_ACOES.
  // Valores extras de hub entram por tela(nome, dados). O snapshot de pista é independente.
  const recebe = {};
  const api = {};
  for (const nome of ['tela', 'estado', 'arvore', 'resultado', 'mensagem', 'carteira']) {
    api[nome] = (...args) => recebe[nome]?.(...args);
  }
  Object.defineProperty(api, 'conectar', {
    value(handlers) { Object.assign(recebe, handlers); }
  });

  const acoes = {};
  for (const nome of ['largar', 'gas', 'marcha', 'nitro', 'pausar', 'escolherCarro',
    'comprarPeca', 'instalarPeca', 'trocarTela']) {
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
    {"id":"civic","nome":"Honda Civic Si","motor":"civic","temCarro":false,"potHp":176,"tqNm":174},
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
  window.ARRANCADA_CATALOGO = { carros, pecas };
})();
