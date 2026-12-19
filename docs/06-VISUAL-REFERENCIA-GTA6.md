# 06 — VISUAL: por que o "GTA 6 no navegador" do chetanankola parece melhor

Ficha levantada em 26/11/2026 a partir do post
`threads.com/@chetanankola/post/DgN7LW-HE_f` → `3ditions.drop3.app`.

## Veredito em uma linha

**Ele não entrega jogo ao vivo — entrega filme.** A página tem **0 canvas** (`document.querySelectorAll('canvas').length === 0`)
e **1 `<video>` tocando MP4**. "GTA 6 style in browser" é o *Three.js renderizado offline*; o visitante recebe
cinema, não jogo. O que ele vende é o **kit de assets 3D**, não o jogo.

## Medições da referência (feitas aqui, não estimadas)

| Item | Número | Como foi medido |
|---|---|---|
| Canvas WebGL na página | **0** | `browser_console` no `/watch/hiroshis-island/` |
| Vídeo tocando | 1 `<video>`, 550×480 | idem |
| Filme de preview (`preview-hq.mp4`) | **2706×2312, 60 fps, 12,88 s, 53,4 MB, 33,2 Mbps** | `ffprobe` em `/tmp/mu.mp4` |
| Filme principal (Hiroshi's Island) | 58,77 s | `video.duration` |
| "Games" do site | 2, ambos **COMING SOON** (3 e 9 wishlists) | filtro Games do próprio site |
| Preço do kit | **$45 → $19,99** | página do produto |
| Tração | **744K views · 16 kits vendidos** | contador do próprio site |
| Elementos de cena que dão o look | fachadas modeladas, postes, palmeiras, muros pintados, carro low-poly, névoa volumétrica, asfalto molhado, bloom, DOF, grão, marca d'água "NEON RAIN" | frames 0/150/300/450/700 (`/tmp/mu_tile.jpg`) |

Nenhum HUD, nenhuma entrada de jogador, câmera em travelling único. É um *hero film* de 13 s em loop/scrub.

## Nossa cena ao vivo (o que existe de verdade)

| Item | Número | Fonte |
|---|---|---|
| Canvas ao vivo | **1280×577**, WebGL real | `bancada.listerfy.com.br/jogo.html` |
| Pista inteira | **94.976 triângulos / 75 draw calls** | `jogo.js:397-398` (medido no portão em 17/11) |
| Assets | 32 arquivos, **7,4 MB** no total | `performance.getEntriesByType('resource')` |
| Cenário é feito de | PNG em plano: `cenario-noite.png`, `skyline-cidade.png`, `arquibancada-publico.png`, `asfalto-tile-2x2.png` | lista de recursos da página |
| Pós-processamento | **nenhum** — sem `EffectComposer`, sem bloom, sem DOF, sem grão | `jogo.js:371-378`; `three.min.js` r128 |
| Névoa na cena do jogo | **nenhuma** (só existe no protótipo `acervo/jogo-ao-vivo/app.js:188`) | busca em `*.js` |
| Sombras | **desligadas** (`shadowMap.enabled = false`, religa depois do 1º quadro) | `jogo.js:377` |
| Tone mapping | ACES Filmic, exposição 1.12 | `jogo.js:375-376` |
| FOV da câmera | **24°** (telefoto — achata a cena) | `jogo.js:381` |

## Por que a diferença parece tão grande (e não é o motor)

Os dois usam Three.js. A diferença é o **orçamento de quadro**:

- Ele gasta **8 s de máquina por quadro** em 60 fps offline (12,88 s de filme a 33 Mbps). Dá para empilhar
  geometria modelada no Blender, luz cozida, névoa volumétrica e pós-processamento pesado.
- Nós gastamos **16,6 ms** por quadro, em celular, com 95 mil triângulos e sem nenhum passe de pós.

Portanto: o teto do nosso visual **não é a engine, é o pipeline de arte**. Temos zero modelo feito em
modelador 3D; o cenário é bilhete-postal (PNG) e a luz é 3 direcionais fixas.

## O que copiar / o que não copiar

**Copiar (é técnica, é nosso direito):**
1. Pós-processamento barato: bloom + DOF leve + grão + vinheta + curva de cor noturna (~1 passe).
2. `FogExp2` com cor casada ao horizonte — é o item que mais "cola" fundo em primeiro plano.
3. Env map procedural (gradiente azul-noite / quente de refletor) para o carro refletir algo.
4. Asfalto com roughness map + reflexo do reflexo (uma textura, não geometria).
5. **Gravar filme da nossa pista** para o topo do site/Instagram: a jogada dele, mas vendendo jogo que existe.

**Não copiar:**
1. Os assets dele (kit pago, licença dele) — e nunca publicar o filme dele como se fosse nosso.
2. A promessa "jogo no navegador" quando é vídeo. Isso é o que ele faz e o que destrói confiança depois.
3. O modelo de negócio de kit: nós já temos o produto jogável, o nosso gargalo é arte, não catálogo.

## Frente de trabalho (o que falta para chegar perto sem virar filme)

| Etapa | Entrega | Custo | Depende de |
|---|---|---|---|
| **1** | Passe de imagem: bloom + DOF + grão + vinheta + `FogExp2` + env map procedural + exposição por cena. Tudo em código, sobre a cena atual. | 4–6 h | nada |
| **2** | Kit noturno de verdade: 20–30 props em Blender (fachada, poste, palmeira, muro pintado, asfalto com roughness). | 20–30 h | **modelador** (não temos) — ou comprar kit pronto (o dele: $19,99 ≈ R$ 108) |
| **3** | Filme de 12 s da nossa pista em 1440p/60 para hero e Reels. | 6 h | etapas 1+2 |
| **4** | Medir portão: 60 fps em celular médio com pós ligado; se cair, cortar DOF antes de cortar bloom. | 2 h | etapa 1 |

Etapa 1 é a única que fecha sozinha e muda o frame da bancada de "faixas cinzas" para "noite úmida".
Etapa 2 sem modelador = comprar kit (decisão de custo do dono).
