Contexto: laboratório de física de um jogo de arrancada (browser, three.js + WASM engine_sim).
Página atual: https://bancada.listerfy.com.br/_lab-inercia/ — 361 linhas, canvas 2D, carro DESENHADO
em retângulos (não é modelo 3D), sem som, sem HUD. Física: aceleração limitada por aderência em
forma fechada, transferência de carga dFz = m*a*h/L, arfagem de 1 GDL (mola+amortecedor),
temperatura de pneu e fumaça. Parâmetros em sliders (massa 1395 kg, CG 0,50 m, entre-eixos 2,70 m,
mola 38 N/mm, µ 1,00, torque no eixo 3470 Nm).

O DONO PEDIU (texto dele): "precisa colocar HUD oficial do jogo e som... usa um carro real com a
camera posicionada de lado. Coloca os cambios, o motor o cambio o nitro, tudo que tinha no
laboratorio de motor... qual o botão de freio?"

O que já existe e pode ser reusado (medido no servidor):
1) HUD oficial: /_arrancada_lab/hud.js (28 KB, IIFE, window.HUD) com monta(pai) e
   desenha(d, agora). d = { carro:{rpmVisor, rpm, marcha, v, temp, nitroKg, nitro, pedal, cortou},
   cfg:{redline, marchas:[...], nitroKg}, distancia, kmhMax, tempo, reacao, plano }.
   Conta-giro e velocímetro em canvas (relogio()), câmbio em H (cambioH()), barra de nitro,
   barra de acelerador, 10 shift lights. MAS monta() também monta MENU/PAUSA/RESULTADO e chama
   abreMenu() no fim — num lab isso cobre a tela.
2) Som do motor: /_lab/motor_main.js (fachada MotorLab) — engine_sim roda em Worker, PCM vai
   para AudioWorklet (worklet.js, node 'dyno-player'). API: boot(carro) -> Promise,
   ligaAudio(destino), tick({rpm, pedal, limite, quebrado}), estado() ->
   {rpmSim, torqueNm, quebrado, ncil, nome, limite, queued, msBlock}. O tick manda ALVO de rpm
   para o dinamômetro (es_set_dyno) com um lead calculado; o giro não é setado direto.
3) Carro real: /models/ferrari-opt.glb (348 KB, 458 Italia) já usado no jogo; câmera de lado
   existe em /_arrancada/cameras.js (plano 'lado').

MINHA HIPÓTESE (como fazer):
- Cena three.js nova e fina (não reaproveitar jogo.js, que carrega pista, rival, árvore de
  largada): carro parado em x=0, mundo passa (listras do asfalto deslocando), câmera lateral fixa
  ortográfica-ish; rodas giram por v/R; inclinação (arfagem/squat) aplicada no root do carro.
- Física: manter v (m/s) como estado e o modelo de aderência em forma fechada, mas trocar o
  "torque no eixo" constante por um TREM DE FORÇA de verdade: rpm = (v/R)*60/2π*relação_total;
  câmbio com 3 modos (automático, manual borboleta E/Q, manual com embreagem SHIFT) e nitro (N).
- Som e giro: MotorLab.tick({rpm, pedal}) a cada quadro, com rpm vindo da RODA quando acoplado
  (é a receita que já funciona: alvo estável em RPM); o torque que entra na força vem de
  MotorLab.estado().torqueNm (motor real do engine_sim) em vez do número fixo de 3470 Nm.
- HUD: copiar hud.js para dentro do lab e, na cópia, pular abreMenu() (flag) — mexer no arquivo
  do jogo está proibido; o CSS do HUD é copiado junto.
- Freio: hoje NÃO existe tecla. No jogo: Espaço = acelerador, ↑/↓ = marcha, N = nitro, C = câmera,
  X = raio-x, R = reiniciar. A física TEM o caminho (fisica.js linha 269: se ent.freio > 0.5 o
  carro trava), mas jogo.js monta ent = {pedal, nitro, emb} e NUNCA passa freio — o freio do
  carro é código morto no jogo. No lab proponho B (segurar) = freio e burnout = B + Espaço.

PERGUNTAS, uma por uma:
1) É isso mesmo? Ou eu não estou visualizando algo? Existe outra arquitetura melhor para juntar
   HUD oficial + som do engine_sim + carro 3D lateral + câmbio/câmbio/nitro num lab de física?
   Liste alternativas rankeadas por risco e como descartar cada uma rápido.
2) Você iria para essa mesma hipótese e para essa mesma solução? Se não, o que faria diferente e por quê?
3) Usar o torque REAL lido do engine_sim (estado().torqueNm) como força motriz, com o rpm sendo
   alvo do dinamômetro, cria laço fechado instável (o alvo depende do torque que depende do alvo)?
   Qual a forma segura: torque do engine_sim como fonte primária, curva rpm->Nm como fallback, ou
   modelar o motor em JS e usar o engine_sim só para o SOM? Justifique com o risco de oscilação.
4) Câmera de lado com carro real: ortográfica ou perspectiva? Como evitar que o carro "deslize"
   visualmente em relação ao asfalto quando a velocidade é alta (aliasing das listras) e como fazer
   a roda girar sem parecer disco de borracha borrada (motion blur x passo de rotação)?
5) Qual o botão de freio mais correto para esse conjunto, considerando que ↑/↓ já é marcha no jogo
   e que o dono testa no teclado? E como o HUD oficial deve mostrar o freio (não existe indicador)?
6) Que testes eu deveria estar rodando e não estou? Que armadilhas você vê em medir esse lab
   com Playwright headless (áudio do worklet, WASM no Worker)?
