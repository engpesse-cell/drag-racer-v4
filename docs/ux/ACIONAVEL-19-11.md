# ACIONÁVEL — o que fecha a revisão de UX/UI (18/11)

Origem: `REVISAO-UX-11-TELAS-18-11.md` (dupla Hermes × GPT). Tudo abaixo tem prova medida no
build no ar. Quem pega, pega inteiro; nada depende de decisão do dono.

## Produtor (`index.html`) — 1 linha desbloqueia as duas camadas da Arte

As duas propostas de tela já existem, medidas e prontas em `arte/ux/`:

```html
<script src="arte/ux/hub-skin.js" defer></script>
<script src="arte/ux/garagem-skin.js" defer></script>
```

Critério de aceite: menu com PISTA em barra vermelha de 64 px + 5 linhas de 52 px (era grade de
6 cartões de 97 px); garagem com os 8 jogáveis no topo e faixa "VITRINE · 13" (era 1 jogável
entre os 8 primeiros). Se uma das duas quebrar, é só remover a linha — as camadas são
reversíveis e não tocam em `hub.js` nem em `garagem-dom.js`.

## Interface (`hub.js`, `hud.js`, `estilo.css`)

1. **Hub**: adotar a skin como código (não como camada) e apagar a linha de programador
   "Garagem e Pista saem do hub e voltam pelo botão MENU de cada tela" — hoje ela aparece para
   o jogador. Padronizar a saída: hoje o hub diz "MENU" e as outras telas dizem "VOLTAR"
   (GPT F-003).
2. **Pré-corrida**: "LARGAR" está com o canto inferior direito coberto pelo botão LOG (GPT
   F-008) e a instrução "segure o FREIO e acelere" não diz a tecla (GPT F-011). Aceite: 0 px
   de sobreposição entre LOG e LARGAR; cada comando com a tecla escrita ao lado.
3. **Garagem**: o selo "EM USO" e a duplicata "VER EM 3D" só fecham aqui — a camada não
   alcança (o botão do cabeçalho não é `button` dentro de `#garagem`, e o id do save não é
   gravado no `data-carro` do cartão). Aceite: 1 selo no carro atual, 1 botão de 3D.
4. **`inert`** nas telas escondidas e foco restaurado ao voltar (hoje volta para o 1º item).

## Sistemas (`carros.json`, `garagem-preview.js`)

1. **"NULL HP · NULL NM"** em 6 de 9 carros na loja e na pré-corrida (GPT F-006). Aceite: 0
   ocorrências de "null" na tela; onde faltar dado, "Potência e torque sem dados".
2. **Massa discordante**: o mesmo "Subaru Impreza WRX STi GC8" aparece com 1.270 kg na garagem
   e 1.400 kg no dinamômetro (GPT F-017).
3. **Prévia ≠ miniatura**: a ficha do Subaru mostra o Lexus azul do menu. Aceite: a prévia e a
   miniatura do mesmo carro saem do mesmo modelo.

## Interface / Produtor (`hud.js`) — resultado

O resultado hoje tem **só ET dos dois carros**: sem RT, sem 60 ft, sem 330 ft, sem MPH de
chegada e sem diferença. O gênero se mede por essa árvore (NHRA). Mais: os números flutuam
sobre o asfalto sem painel (branco sobre cinza ≈ 2,5:1), o cronômetro fica por baixo do rótulo
"CHEGADA", os instrumentos da corrida continuam visíveis a ~40% atrás do resultado e não há
nenhum botão — só a dica "R corre de novo · G volta a garagem" em 11 px.

## QA — portão desta frente

- 11 telas alcançáveis e voltando certo, em 1440×900 e 390×844.
- **0 cliques de mouse** do boot ao resultado (padrão do Drag Racer V3: "PRESS SPACE TO SKIP").
- 0 px de sobreposição entre texto e painel em qualquer tela (a garagem tinha 300 px).
- contraste ≥ 4,5:1 no texto essencial, alvo ≥ 44 px, fonte ≥ 12 px.
- 0 "null", 0 texto de programador na tela.

## Feito pela Arte nesta rodada (não precisa refazer)

- `arte/ux/hub-skin.js` — hub: comando + lista de texto (medido 1180×193 → 6 linhas de 52 px).
- `arte/ux/garagem-skin.js` — garagem: jogáveis no topo (1 → 8), corte de texto resolvido
  (fim em x=1099 → 879), vitrine legível, setas na grade.
- `pista.js` — paleta da torcida sai do arco-íris/roxo para tinta/prata/vermelho/off-white.
  **Pendente de publicação** (o build no ar só muda com o `publicar-arrancada.sh`, que espelha
  `*.js` de todos os cargos — quem publica é o regente).
