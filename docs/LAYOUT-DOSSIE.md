# LAYOUT DOSSIE — ARRANCADA (8 telas, medido no CSS/DOM do que está no ar)

Regra do dono (17/11, `12-REGRA-DA-HIPOTESE.md` §"Extensão para ARTE e LAYOUT"): antes de
fechar layout, este dossiê vai ao GPT como PERGUNTA; a resposta dele entra como PROPOSTA e a
decisão final é técnica (orçamento de quadro, alvo de toque 44 px, contraste medido).

**Como foi medido**: leitura do CSS/HTML publicados (`index.html` no ar, linhas citadas) e das
medições já feitas em bancada. Onde não há número medido, está escrito **NÃO MEDIDO** — não
invento px. Tokens globais: `index.html:25-30`.

| token | HEX | uso |
|---|---|---|
| `--tinta` | `#090B0F` | fundo, céu, noite |
| `--tinta2` | `#171B22` | asfalto, painéis, cards |
| `--tinta3` | `#151a20` | camada intermediária |
| `--papel` | `#F1F2F4` | texto principal |
| `--apagado` | `#BFC4CB` | texto secundário, réguas |
| `--ambar` | `#D9A441` | foco, luz, alerta quente |
| `--verde` | `#45A875` | confirmação |
| `--linha` | `#242A33` | bordas de 1 px |
| `--vermelho-acao` | vermelho da marca (`#C91F2C` no brand book) | botão primário |

Tipografia: **Barlow Condensed** (display/texto) + **JetBrains Mono** (todo número que corre,
com `font-variant-numeric: tabular-nums`). Escala praticada: 12 / 14 / 19 / 38 / clamp(38–72).

---

## 1 · LOGIN / ABERTURA
- **O que existe**: tela de entrada com o `scene.gltf` atrás e o painel de menu por cima.
- **Grid**: painel `width: min(var(--menu-largo), 86vw)`, padding lateral `clamp(20px,6vw,84px)`
  e inferior `clamp(30px,10vh,var(--leitura-cel))` (`index.html:242`).
- **Hierarquia**: olho (12 px, `ls .30em`, `#BFC4CB`) → título (clamp 3,25rem–9vw–leitura-cel,
  peso 700, `line-height .86`, `#F1F2F4`) → régua 64×2 px `#C91F2C` → subtítulo 14 px
  `rgba(232,228,218,.62)` → botões → pé 12 px `rgba(150,159,168,.95)` (`:243-250`).
- **Defeito honesto**: a abertura é **menu de web**: texto empilhado à esquerda, botão retangular
  com borda de 1 px. Não há câmera reagindo ao ponteiro, não há o carro em destaque como sujeito
  da tela (ele é fundo), não há som de pista na entrada. Jogo de corrida abre com **carro grande,
  luz e movimento**; aqui o protagonista é a tipografia.

## 2 · MENU PRINCIPAL
- **O que existe**: mesma estrutura do login; `ENTRAR` = `.bt.bt-p` (fundo vermelho, peso 600,
  `ls .14em`, caixa alta) + `CONFIGURAÇÕES` = `.bt.bt-g` (`index.html:202-229, 275`).
- **Botões**: `min-width: var(--relogio)`, raio pequeno, sem ícone, sem estado de "jogável/
  bloqueado" desenhado além de texto.
- **Defeito**: dois botões de peso igual lado a lado (`gap:12px`, `:248`). Em jogo, **um** CTA
  domina e o resto é secundário/silhueta. Hoje lê como formulário.

## 3 · GARAGEM
- **O que existe**: grade de cards `.gc-card` (nome, motor, cilindros, potência, torque, hp/kg,
  rótulo da carroceria), entrada animada `gar-entra .22s ease-out` (`index.html:190`).
- **Números medidos antes**: fluxo desktop **39/39 PASS** na bancada (`teste_fluxo.py`), custo do
  HUD **2,87 ms** médio no celular.
- **Defeito**: hoje é **catálogo de produto** (card com 6 linhas de ficha técnica), não vitrine de
  jogo. Falta: carro em 3D girando dentro do card selecionado, estado "sem carro" com selo visual,
  e uma única ação dominante ("CORRER COM ESTE"). O dono já cobrou: **não viu o carro em nenhum
  print** — o card fala do carro por texto, não por imagem.

## 4 · DINAMÔMETRO
- **O que existe**: canvas próprio com curva desenhada em 2D (`hud.js:492` — centro `W/2, H/2+6`,
  raio `W*0.40`), rótulos em `font = 600 …px "Barlow Condensed"` (`:514`).
- **Defeito**: é um **gráfico de relatório**: eixos, legenda, números. Em jogo, dinâmica se mostra
  no comportamento (giro subindo, ponteiro varrendo) — hoje é planilha plotada.

## 5 · LOJA
- **O que existe**: cards de item com preço e desbloqueio (mesmo padrão visual dos cards da garagem).
- **NÃO MEDIDO**: não há página de loja viva no domínio hoje; o layout existe no CSS de cards.
- **Defeito**: mesma gramática de e-commerce (card + preço + botão). Jogo usa **prateleira com
  silhueta/ícone**, comparação inline e feedback de "não dá pra comprar" imediato.

## 6 · PRÉ-CORRIDA
- **O que existe**: contagem e árvore de largada no canvas 3D; o HUD da árvore está em DOM
  (`.arv-col`, lâmpadas 20×20 px, `gap:8px`, `border-radius:8px`, `index.html:100-106`).
- **Defeito**: a árvore de largada aparece **duas vezes** (3D e DOM) com gramáticas diferentes.
  Em jogo, o objeto 3D é a fonte; o DOM só confirma estado.

## 7 · HUD DE CORRIDA
- **Medido**: `hud-topo` **93 px** e `hud-base` **224 px** (travados, provados 39/39);
  tempo `38 px` mono peso 700 `ls -.02em`; distância `19 px`; marcha `clamp(30px,4.4vw,58px)`;
  velocidade `clamp(22px,6.4vw,32px)`; LEDs de 6 px de altura com `gap:4px` (`index.html:75-153`).
- **Defeito**: é a tela mais próxima de "cara de jogo" do projeto — e a única. O problema é o
  contraste de linguagem com as telas de fora da corrida: aqui é instrumento, lá é folheto.

## 8 · RESULTADO
- **O que existe**: `.res-card` `width:min(var(--res-largo),92vw)`, `max-height:92vh`,
  `overflow-y:auto`, `padding:24px` (`index.html:254`); veredito `clamp(38px,7vw,72px)` com
  cor por estado (`venceu` papel / `perdeu` vermelho / `empate` âmbar / `espera` apagado)
  (`:259-264`); duelo em grid `1fr auto 1fr` com tempos em mono `clamp(26px,5vw,42px)` (`:265-272`).
- **Defeito**: card central com **scroll interno** (`max-height:92vh; overflow-y:auto`) — isso é
  padrão de site, não de jogo: em jogo a tela de resultado **cabe** ou pagina com uma tecla.

---

## O QUE JÁ ESTÁ FORA DO PADRÃO DE JOGO (sem esperar o GPT)

1. **Botão retangular com borda de 1 px como controle principal.** Jogo usa forma com peso, sombra
   curta e estado físico (pressionado/held). `.bt{border:1px solid}` (`:202-229`).
2. **Texto empilhado como hierarquia.** Olho → título → régua → subtítulo → botões → pé é
   estrutura de **landing page** (`:243-250`). Jogo hierarquiza por **espaço e luz**, não por ordem
   de leitura de folheto.
3. **Dois CTAs de peso igual** no menu (`gap:12px`, `:248`). Sem CTA dominante não há cara de jogo.
4. **Ficha técnica em card** na garagem (6 pares rótulo/valor). Vira "catálogo de loja".
5. **Nenhuma imagem do carro** nas telas fora da corrida — o dono já cobrou isso. Card fala do
   carro em texto; jogo mostra o carro.
6. **Scroll dentro de card** no resultado (`max-height:92vh; overflow-y:auto`) — comportamento web.
7. **Dinamômetro como gráfico de relatório** (`hud.js:492`), não como instrumento vivo.
8. **Árvore de largada duplicada** (3D + DOM) com duas linguagens visuais.
9. **Zero motion de entrada** além de `gar-entra .22s` — jogo tem transição de cena (wipe, push,
   fade com duração e curva declaradas).
10. **Nenhum som de interface** declarado nas telas (só pista). Em jogo, hover/click tem voz.

---

## BLOCO DE PERGUNTA AO GPT (copiar e colar)

```text
Contexto: estou fechando o layout de um jogo de arrancada (drag racing) 3D no navegador,
com 8 telas: abertura/login, menu, garagem, dinamômetro, loja, pré-corrida, HUD de corrida
e resultado. Estética declarada: tinta e off-white, alto contraste, luz de sódio âmbar,
nada de roxo, nada de glow. Tipografia Barlow Condensed + JetBrains Mono para todo número.

MEDIÇÕES REAIS (não são estimativas):
- Paleta: fundo #090B0F, painel #171B22, camada #151a20, texto #F1F2F4, secundário #BFC4CB,
  borda #242A33 (1 px), âmbar #D9A441, verde #45A875, vermelho de ação #C91F2C.
- Escala tipográfica praticada: 12 / 14 / 19 / 38 px + clamp(38–72) para veredito.
- Menu: painel width min(56ch,86vw), padding lateral clamp(20px,6vw,84px); olho 12 px ls .30em;
  título clamp(3.25rem,9vw,≈64px) peso 700 line-height .86; régua 64×2 px vermelha; subtítulo
  14 px 62% de opacidade; dois botões lado a lado, gap 12 px, borda 1 px, raio pequeno,
  caixa alta ls .14em; pé 12 px.
- Garagem: grade de cards com 6 pares rótulo/valor (nome, motor, cilindros, potência, torque,
  hp/kg) e rótulo da carroceria; entrada com animação de 0,22 s ease-out.
- HUD de corrida: faixa superior 93 px e inferior 224 px; tempo 38 px mono peso 700 ls -.02em;
  distância 19 px; marcha clamp(30–58 px); velocidade clamp(22–32 px); LEDs de 6 px com gap 4 px;
  alvo de toque mínimo no celular: 44 px.
- Resultado: card central, largura min(92vw), max-height 92vh com scroll interno, padding 24 px;
  veredito clamp(38–72) px colorido por estado; duelo em grid 1fr auto 1fr com tempos mono.

DEFEITOS QUE EU JÁ VEJO: (1) botão retangular com borda de 1 px como controle principal;
(2) hierarquia por empilhamento de texto típica de landing page; (3) dois CTAs de peso igual
no menu; (4) ficha técnica em card na garagem, sem imagem do carro em nenhuma tela fora da
corrida; (5) scroll dentro de card no resultado; (6) dinamômetro como gráfico de relatório e
não como instrumento vivo; (7) árvore de largada duplicada (3D + DOM) com duas linguagens.

Perguntas, uma a uma e direto ao ponto:
1. Isso parece jogo de verdade ou parece página web com tema? Diga o que denuncia.
2. O que está fora de lugar na HIERARQUIA (o que deveria dominar e não domina)?
3. O que está fora de lugar no PESO VISUAL (contraste, tamanho, densidade) e no RITMO
   (espaçamento vertical, cadência entre blocos)?
4. Que jogos de corrida fazem essas telas melhor e o que exatamente eles fazem diferente
   (cite o elemento, não o jogo em geral)?
5. Você iria por esse layout? Se sim, o que manteria intacto? Se não, o que faria no lugar,
   na ordem em que faria?
6. O que eu deveria MEDIR para provar que melhorou? Me dê métricas com número e alvo
   (ex.: razão de área do CTA principal, contraste mínima, tempo até o primeiro clique,
   nº de elementos acima da dobra, alvo de toque).
Responda em português, em lista, sem elogio. Onde você não tiver certeza, diga "não sei".
```

**Regra de decisão depois da resposta**: entra o que couber no orçamento de quadro medido, no
alvo de toque de 44 px no celular e no contraste medido (AA para texto). O que não couber é
descartado **com o motivo escrito** aqui, não silenciosamente.
