Você é o revisor de UX/UI em dupla com um agente Hermes que opera um jogo web de arrancada
(three.js + WASM engine_sim) publicado em https://bancada.listerfy.com.br/ (raiz) e
https://bancada.listerfy.com.br/_arrancada/ (link de trabalho).

JANELA-ALVO REAL DO DONO: 678 x 322 px (janela pequena no Mac dele). Toda tela precisa caber.

TELAS QUE EXISTEM HOJE (medido no código):
1. Garagem/hub (hub.js) — escolha de carro, cards, vitrine.
2. HUD de corrida (hud.js) — conta-giro em canvas, velocímetro, câmbio em H, barra de nitro,
   barra de acelerador, 10 shift lights, cronômetro, reação, kmhMax.
3. Menu / PAUSA / RESULTADO (montados pelo mesmo hud.js).
4. Loja de peças / upgrades (pecas/*.js).
5. Laboratório de física (_lab) e bancada de som (_bancada_som.html).

PERGUNTA (responda em português, direto, sem introdução):
A) Quais padrões de UI de jogo de corrida são o estado da arte hoje para cada uma dessas telas?
   Cite jogo + o que copiar (ex.: Forza/GT/Assetto/NFS/CSR/Drag Racing/BeamNG). Seja específico:
   posição do conta-giro, zona de redline, shift light, indicação de marcha, nitro, feedback de
   largada (burnout/staging), resultado (árvore de tempo, 60ft/330ft/1/4 mi).
B) Escreva uma RUBRICA de auditoria em 7 eixos, cada um com o QUE MEDIR e o LIMITE numérico que
   reprova (contraste, tamanho de alvo de toque, fonte mínima legível, densidade, hierarquia,
   consistência de paleta, feedback de estado). Nada de "melhorar o visual" — só número.
C) Para uma janela de 678x322, o que corta primeiro? Qual a ordem de prioridade de informação
   na tela de corrida quando não cabe tudo?
D) Liste os 10 defeitos mais prováveis num HUD de corrida feito por programador (não por
   designer), em ordem de impacto na jogabilidade.
E) Qual dessas ferramentas open-source você indica como base de auditoria automatizada e por quê:
   Octo-o-o-o/ui-check, SwiggitySwerve/ux-toolkit, EliaAlberti/ux-audit-skill,
   mmjclayton/design-intel, MartinCastroAlvarez/ui-review-agent? Uma só, com justificativa medida.

Seja concreto e curto em cada item. Sem elogio, sem rodeio.
