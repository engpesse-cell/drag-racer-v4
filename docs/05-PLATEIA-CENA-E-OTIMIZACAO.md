# 05 — PLATEIA, CENA E OTIMIZAÇÃO (pesquisa de 16/11, aplicada ao ARRANCADA)

Pergunta do dono: *"o cara do Instagram não tinha vários personagens — tinha combos de grupos de
personagens e combos de animação; cores e movimentação combinadas sortidamente, e ele jogava vários
blocos disso na plateia"*. É exatamente isso. O nome técnico é **crowd instanciado com variação
combinatória e animação no shader**. Abaixo, a técnica, as fontes, e o que já está provado aqui.

## 1. A técnica em quatro peças

1. **Um corpo genérico mesclado, não N personagens.** Todas as pessoas compartilham **uma única
   `BufferGeometry`**, e cada vértice leva um atributo dizendo a que parte pertence (perna, torso,
   cabeça, braço E, braço D). O shader trata cada parte diferente sem malha separada. Isso é o que
   permite a torcida inteira caber em **1 draw call**.
2. **Combos sorteados por instância.** Cada pessoa recebe, por sorteio determinístico: cor de camisa,
   cor de calça, tom de pele, **tipo de animação** (parado / pula / acena / aponta), fase e velocidade.
   Com 8 × 4 × 4 × 4 × fase × escala não se vê repetição em 500 pessoas — e o custo é o mesmo de uma.
3. **Animação no vertex shader.** Ninguém anima pessoa no CPU: o shader recebe o tempo e a fase e
   desloca os vértices (braço gira no ombro, corpo pula). CPU fica em ~zero por pessoa.
4. **Blocos e LOD.** A plateia é colocada em **blocos de arquibancada** (fileiras × colunas) para
   culling por bloco; quem está longe usa menos detalhe (ou impostor/billboard) e atualiza menos.

## 2. Fontes (com os números que importam)

- **three.js forum — "One Draw Call, Massive Crowd"** (fev/2026): torcida animada inteira em **um
  `InstancedMesh`** com ID por vértice para separar cabeça/torso/pernas; cores e flags empacotadas em
  poucos atributos; **LOD no shader** (longe = menos peças, e quem está de costas cai de nível antes);
  trabalho amortizado entre quadros; **trig cacheada rendeu +25 fps** no autor. Resultado na máquina
  dele: **100.000 pessoas a 240 fps, GPU < 2 ms, CPU ~0,1 ms**.
  <https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928>
- **three.js docs — InstancedMesh / BatchedMesh**: `InstancedMesh` = mesma geometria, várias cópias,
  1 draw call; `BatchedMesh` = **geometrias diferentes** no mesmo material, também 1 draw call. Para
  plateia com variação de corpo de verdade, `BatchedMesh` é o caminho; para 1 corpo + atributos
  (o nosso caso), `InstancedMesh` basta.
  <https://threejs.org/docs/pages/InstancedMesh> · <https://threejs.org/docs/pages/BatchedMesh>
- **arXiv 2501.17085 (CrowdSplat / LOD de avatares)**: em multidão, o que decide o custo é a
  **representação por nível de detalhe** — avatar completo perto, simplificado no meio, *point splat*
  longe. Serve de régua para escolher o LOD por fileira de arquibancada.
  <https://arxiv.org/html/2501.17085>
- **Geopostors / impostores 3D**: para multidão distante, impostor geométrico custa uma fração do
  skinned mesh. <https://dl.acm.org/doi/10.1145/1053427.1053443>

## 3. Provado aqui, hoje (16/11) — arquivo e medição

`arte/plateia/prova-plateia.html` (publicado em
`https://bancada.listerfy.com.br/arte/plateia/prova-plateia.html`) implementa as quatro peças:

- **476 pessoas** em 14 fileiras × 34 colunas, com **1 draw call** para a torcida (18 no total, os
  outros são os degraus, o muro, a pista e a faixa).
- **28.744 triângulos** no total da cena (≈ 60 tris por pessoa).
- Combos: **camisa 8 × calça 4 × pele 4 × animação 4** × fase × velocidade × escala, sorteados com
  semente fixa (mesma plateia todo boot — reprodutível para medir).
- 4 animações no shader: parado (balança), pula (braço pra cima), acena (um braço), aponta.
- **0 erro de página.** O fps de 4–7 no print é do renderizador **por software** (swiftshader) do
  servidor de teste — em GPU real é outra ordem (a fonte acima mede 240 fps com 100 mil).

## 4. O que entra no jogo (decisão)

1. **Substituir o campo de pinos** (o que aparece hoje na arquibancada) por esta plateia instanciada.
2. Meta: **800 a 1.500 pessoas** na arquibancada da pista, custando **≤ 2 draw calls** e **≤ 0,6 ms**
   de GPU. Acima de ~2.000, dividir em blocos e dar LOD por fileira.
3. Blocos: cada bloco de arquibancada é um `InstancedMesh` próprio (permite culling e LOD por bloco).
4. Regra dura: **nada de animar pessoa no CPU**; nada de uma malha por torcedor; nada de textura por
   pessoa.
5. Medir sempre: `renderer.info.render.calls`, triângulos, ms por subsistema. Número antes → depois.

## 5. Telas e cenários (o resto da pergunta do dono)

- O cenário de arquibancada já tem arte gerada (`arte/lote/arquibancada-publico.png`,
  `cenario-dia/noite/entardecer/chuva`). A regra de produção de tela do projeto continua:
  **arte de fundo 16:9 sem esticar + HUD em DOM (nunca dentro do canvas)** + medir contraste (≥ 4,5:1)
  e alvo de toque (≥ 44 px).
- Para criar telas rápido: uma tela = **um arquivo de layout + um estado no save + uma medida**.
  Tela sem medição não entra (regra da esteira).
