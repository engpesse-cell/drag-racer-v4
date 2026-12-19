# 15 — FLUXO DO DRAG RACER V3 (referência) E FILA DE REFINAMENTO

Escrito em 17/11/26 por ordem do dono: *"Seja um jogador do v3, entre em tudo, investigue
todos os botões e função... estude e implemente o mesmo fluxo."*

## 1. O fluxo do V3 (fonte: página oficial + instruções do jogo)

Fonte: addictinggames.com/sports/drag-racer-v3 (release 16/02/2010) — descrição e
"INSTRUCTIONS" da própria página.

1. **Menu raiz: ARCADE ou CARREIRA.**
   - *Arcade*: "pitting any car of your choosing to any other car" — escolho MEU carro,
     escolho o RIVAL, corro. Sem economia.
   - *Carreira*: "buying a vehicle... race for fun, for money, or even for the title to a
     vehicle" → ganho dinheiro → "upgrade your vehicle further" → "car shows for even more
     money" → "advance in rank, unlock additional vehicles — faster and more exotic".
2. **Antes de cada corrida** (as duas instruções explícitas):
   - **digitar a DISTÂNCIA** da corrida;
   - **escolher o TIPO DE RACER**: *fun* (diversão), *wager* (aposta em dinheiro),
     **pink slip** (o carro do perdedor troca de dono).
3. **Customização**: menus por categoria de peça, todas compráveis (motor, câmbio, pneu...).
4. **Largada**: espaço no verde; **setas cima/baixo trocam de marcha**.
5. **Progressão**: rank sobe → carros mais rápidos e exóticos liberados.

## 2. Onde o nosso jogo está diferente (medido no nosso código)

| V3 | o nosso hoje | falta |
|---|---|---|
| Menu com ARCADE × CARREIRA | menu único: Garagem/Dínamo/Loja/Pista/Ranking/Perfil | separar as duas portas |
| Rival ESCOLHIDO no arcade | `escolheRival()` automático por potência/kg | seletor de rival |
| Distância digitada antes da corrida | 201/402/804 fixos na HUD | campo de distância |
| Tipo de racer: fun / wager / pink slip | prêmio automático por vitória | aposta e "documento" (pink slip) |
| Peças por categoria, compráveis | catálogo de 5 slots, já com preço | mais itens por slot |
| Marcha por seta | **não existia troca** — carro preso em 1ª | resolvido hoje: automático em toque |
| Rank que desbloqueia carro | vitrine mostra, não desbloqueia | régua de rank |

## 3. O que foi corrigido hoje (com prova)

* **Acelerador por toque longo no iPhone** — o gesto virava seleção de texto e o iOS
  cancelava: CSS (`touch-action:none`, `-webkit-touch-callout:none`, `user-select:none`),
  `touchstart` com `preventDefault`, `pointercancel` tratado como soltura, `contextmenu`
  e `selectstart` bloqueados.
* **Câmbio automático do jogador** — `jogo.js` só trocava marcha no rival; o carro do
  jogador ficava travado em 1ª. Medido em navegador (iPhone emulado):

| carro | antes | depois |
|---|---|---|
| BMW E36 | ET 39,9 s · 32 km/h · 1ª | **ET 17,09 s · 146 km/h · até 3ª** |
| Audi B2 | — | **ET 17,05 s · 145 km/h · 4ª** |
| Ferrari 458 | — | **ET 13,89 s · 202 km/h · 6ª** |

Bancada de linha de comando (mesma física, sem navegador): bmw 17,27 · audi 16,78 ·
ej25 15,61 · corvette 14,94 · ferrari 14,03 s. Navegador e bancada batem.

## 4. Fila de refinamento (ordem do dono, 17/11) — nenhum item depende de pergunta

1. **Suspensão e movimento da carroceria**: rolagem (roll), mergulho no freio, squat na
   arrancada; a roda acompanha o asfalto. Medir em 3 pontos: largada, troca de marcha, meta.
2. **Câmera**: blur de velocidade acima de X km/h; abertura (FOV) abrindo com a velocidade;
   shake já existe (`Cameras.sacode`) — amarrar ao dado, não ao gosto.
3. **Take da chegada**: hoje travado/fechado — abrir o enquadramento e deixar a passagem
   da linha ser vista de fora, com a placa de 402 m legível.
4. **Layout dos controles no iPhone**: área de toque do acelerador, zona morta, botão de
   nitro e de pausa longe do polegar.
5. **Fluxo V3** (tabela da §2): ARCADE × CARREIRA, rival, distância, tipo de racer.
6. **Varredura de botões**: cada botão de cada tela, com prova de efeito (o teste
   `testes/loop_jogo.py` já sobe o jogo e corre uma prova completa).
7. **Lista de 50 "tells" de vibe coding** — bloco pronto para o GPT (no chat).
