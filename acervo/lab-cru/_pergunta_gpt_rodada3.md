Contexto: laboratório de física de um jogo de arrancada no navegador (three.js + WASM engine_sim),
https://bancada.listerfy.com.br/_lab-inercia/ . Hoje ele simula: Ferrari 458 (1.485 kg, 2,65 m de
entre-eixos, 42/58, roda 0,335 m, 7 marchas 3,37-0,79 / final 4,44, 562 cv), pneu com curva
longitudinal (pico 10% de slip), transferência de carga, arfagem de 1 GDL (mola 62 N/mm,
amortecedor 6 kN·s/m por eixo), embreagem com capacidade, câmbio com 3 modos, freio 1,30 g
repartido 68/32 limitado por µFz por eixo, nitro, combustível por BSFC, controle de tração
(regulador de escorregamento) e balanço de energia fechando em 0,2%.

O OBJETIVO declarado pelo dono (texto dele): "replicar o comportamento do mundo real no carro,
com todas as variáveis do mundo real. Quando num cenário onde tem descidas e subidas como na
pista da rota 66, como a suspensão se comportaria". E quer o MVP do jogo com a MESMA câmera
lateral do laboratório (ele diz que lembra o Drag Racer v3).

PERGUNTAS, uma por uma:

1) VARIÁVEIS DE AMBIENTE — liste de forma exaustiva e hierarquizada tudo que afeta o carro no
   mundo real e que eu deveria ter: vento (velocidade E direção relativa ao carro, incluindo
   rajada/espectro e camada limite perto do solo), temperatura e pressão ambiente, altitude,
   umidade, densidade do ar (e como calcular), radiação solar e temperatura do asfalto, chuva/
   asfalto molhado, tipo e estado do piso (µ e Crr por piso), inclinação longitudinal e
   transversal da pista (rampa, aclive, declive, greide), curvatura, altitude ao longo da pista,
   qualidade do ar/poeira, altitude × potência do motor (ar rarefeito), curva de potência
   corrigida por densidade (SAE/DIN), efeito do vento de cauda na arrancada e na frenagem.
   Para cada uma: a FÓRMULA que importa (com ordem de grandeza do efeito num carro desses) e a
   ordem em que ela entra no meu laço de 2 ms. Seja numérico: quanto o 0-200 muda com vento de
   cauda de 30 km/h, quanto muda com 1.000 m de altitude, quanto muda com asfalto molhado.

2) SUSPENSÃO EM PISTA COM ACLIVE/DECLIVE — hoje minha arfagem é 1 GDL de mola+amortecedor.
   Como modelar de verdade para responder "como a suspensão se comporta numa descida e numa
   subida"? (repartição de carga estática pela inclinação, pitch de 2 GDL com e sem
   anti-dive/anti-squat, efeito do ângulo da rampa na transferência de carga, fim de curso e
   batente, descolamento de roda em crista de lombada, carga dinâmica ao passar por emenda).

3) PERCEPÇÃO DE VELOCIDADE (óptica) — o dono pediu "nada com cara de fake". Liste o que o
   cérebro usa para sentir velocidade e como reproduzir cada item numa cena lateral 2.5D:
   paralaxe de camadas (que fração da velocidade real cada camada deve ter e por quê), cadência
   das faixas tracejadas e a distância mínima entre marcas antes de virar ilusão de roda para
   trás (aliasing temporal — a regra de Nyquist aplicada a um padrão periódico que passa pela
   tela), borrão de movimento (quando usar, quanto, e quando ele estraga), vibração de câmera
   (amplitude por faixa de velocidade), FOV e distância focal, compressão de perspectiva,
   granulação/ruído de asfalto, oclusão de elementos próximos, tempo de exposição.
   Como medir objetivamente "sensação de velocidade" em vez de opinar.

4) CÂMERA LATERAL COMO MVP DO JOGO — qual a sua opinião técnica: a câmera lateral fixa
   ortográfica do laboratório serve como formato principal de um jogo de arrancada (o dono
   comparou com o Drag Racer v3)? Liste o que ganha (legibilidade de arfagem, de patinagem, de
   troca), o que perde (noção de distância percorrida, curva), e como resolver o que perde sem
   perder a leitura lateral. Se a resposta for sim, qual deve ser a geometria exata (distância,
   FOV, altura, quanto de paralaxe) e o que deve ter no HUD para o jogador entender "estou
   ganhando/perdendo".

5) HUD do laboratório — o dono quer o painel com "cara de GAME" mas legível como instrumento.
   Que hierarquia de informação você recomenda para um HUD lateral de arrancada (o que fica
   grande, o que fica pequeno, o que morre), e o que deve aparecer só no laboratório e nunca no
   jogo.

6) LOG DE MONITORAMENTO TOTAL — o dono pediu "um log que monitore extremamente tudo: carga nas
   suspensões ao acelerar e frear, trepidação do motor, trepidação da carroceria, o que acontece
   ao passar por buraco/ressalto, temperatura do pneu, do motor, admissão, exatamente tudo o que
   ele nem sabe que existe". Especifique o CONJUNTO DE CANAIS de um log assim (nome, unidade,
   taxa de amostragem, e por que cada um), o formato (amostra por passo? eventos? agregados?), e
   como detectar automaticamente um evento (buraco, batente, corte, patinagem) sem enxurrar o
   arquivo.

7) BURACO E RESSALTO — modele o que acontece fisicamente quando a roda passa por um buraco de
   6 cm e por um ressalto de 4 cm a 60 km/h: entrada de energia na suspensão, pico de carga,
   perda de contato com o solo, efeito na aderência e no conforto. Que equações e que estados
   eu preciso acrescentar (curso de suspensão, batente, massa não suspensa)?
