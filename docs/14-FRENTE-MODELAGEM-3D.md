# 14 — FRENTE DE MODELAGEM DE CARROCERIA (corpos 3D dos veículos)

Aberto em 17/11/26 pelo regente, por ordem do dono: *"tem que ser criada uma frente de
modelagem dos modelos 3D dos veículos das montadoras"*.

---

## 1. Decisão do regente (1 linha)

**EMENDA 17/11 (ordem do dono: "esquece licença, agora é só eu e meu amigo jogando"):**
licença SAI do escopo. Os 7 modelos em disco entram no jogo como estão — inclusive os NC
(Audi B2, Impreza 22B) e os de origem não declarada (ferrari.glb, corvette.glb). O que
continua valendo é o resto: **medida** (13 cotas), **teto de triângulos** e **prova**.
Ver §7.

**A frente é `carroceria medida` — 1 carro = 1 arquivo `carrocerias-<id>.js`,
régua = ficha oficial + desenho ortográfico lateral medido em px, 13 cotas verdes na
página de prova, teto de 8.000 triângulos por corpo. Nada de imagem→3D, nada de GLB de
origem desconhecida.**

Fonte da decisão: o único corpo já fechado nesse método é o **EJ25** — `carrocerias-ej25.js`,
**6.166 triângulos**, 13 medidas verdes em `arte/PROVA-EJ25.html`
(entre-eixos 2,520 · bitola 1,490 · cintura 61,1% da altura · banda do aro 21,7% ≥ mín 6%).
Custo medido desse corpo: **1 dia útil de 1 cargo**. Um GLB de Sketchfab custa 0 h de
modelagem mas **358.788 triângulos (ferrari.glb) e 203.763 (corvette.glb)** e não aceita
medição: não há gate para provar que bate com a ficha.

---

## 2. Inventário medido hoje (17/11, 05:2x CET)

Contagem de triângulos lida do próprio GLB (`accessors`), licença lida do `license.txt`
que acompanha cada modelo.

| carro | arquivo no host | triângulos | licença | no jogo? |
|---|---|---|---|---|
| Ferrari 458 | `models/ferrari.glb` (1.642 KB, FBX2glTF) | **358.788** | **sem license.txt** | sim |
| Corvette Z06 | `models/corvette.glb` (1.755 KB, glTF-Transform) | **203.763** | **sem license.txt** | sim |
| BMW E36 | `models/bmw/scene.gltf` + `scene.bin` 1,7 MB | não contado (gltf externo) | **CC-BY-4.0** (comercial OK, crédito) | não |
| Corvette C5 | `models/ls/scene.gltf` + 1,8 MB | idem | **CC-BY-4.0** | não |
| Supra mk4 | `models/supra/scene.gltf` + 11,8 MB | idem | **CC-BY-4.0** | não |
| Audi Quattro B2 | `models/audi/scene.gltf` + 2,1 MB | idem | **CC-BY-NC-SA-4.0** (proíbe comercial) | não |
| Impreza 22B STi | `models/impreza/scene.gltf` + 3,8 MB | idem | **CC-BY-NC-SA-4.0** (proíbe comercial) | não |
| Impreza EJ25 (código) | `carrocerias-ej25.js` (36 KB) | **6.166** | obra própria | **não** (só na prova) |

**Estado da vitrine:** 21 carros listados, **2 com carro** (`ferrari`, `corvette`),
**19 sem carro** (`rotulo: "vitrine · sem carro"` em `carros.json`).

**Três fatos que abrem a frente, com número:**
1. **19 de 21** carros não têm corpo. O jogo tem 20 motores e 2 caras.
2. **2 dos 7 modelos em disco proíbem uso comercial** (NC) e **2 não têm licença
   declarada** — os dois que estão no ar. Para um jogo **mundial** (ordem do dono), isso
   vira problema de contrato, não de gosto.
3. O corpo próprio existe (EJ25, 6.166 tri) e **não está ligado ao jogo**: `jogo.js:722`
   (`urlCarroceria`) transforma qualquer `arquivo` em `/models/<nome>.glb` e nunca deixa
   passar o prefixo `codigo:` que `pista.js:953` já sabe ler. É 1 linha.

---

## 3. Contrato do corpo (o que a frente entrega por carro)

1 carro = 1 arquivo `carrocerias-<id>.js`, carregado por `<script>` clássico, API
`window.Carrocerias.<id>(corHex) -> THREE.Group` com `userData.rodas` (4 grupos de roda).

**Régua obrigatória (as duas juntas):**
- ficha oficial da montadora (comprimento, largura, altura, entre-eixos, bitola, aro,
  Cd e área, ano/geração) — vai no comentário do topo, com fonte;
- desenho ortográfico lateral (blueprint) **medido em px** e convertido por escala
  vertical px/m. Exemplo do EJ25: base do vidro a 135 px de 223 px = 60,0% da altura.

**13 cotas do portão (`arte/PROVA-<id>.html`, mesmo gabarito do EJ25):**

| cota | régua | tolerância |
|---|---|---|
| comprimento / largura / altura | ficha | ±1% |
| entre-eixos | ficha | ±5 mm |
| bitola | ficha | ±5 mm |
| pneu · aro | ficha (aro, Ø) | ±2% |
| banda do aro (metal visível) | Ø do pneu | **≥ 6%** |
| cintura (% da altura) | blueprint px | ±2 p.p. |
| vidro dianteiro (altura) | blueprint px | ±2 p.p. |
| nariz / linha do para-lama | blueprint px | ±3 cm |
| saúde do loft (dup / zero / face aberta) | malha | **0 / 0 / 0** |
| malhas / triângulos | malha | **≤ 8.000 tri** |
| piso (y mín.) | malha | = 0,000 |
| rodas em `userData` | grupo | 4 |
| cor por material próprio | material | corpo pinta, roda NÃO pinta |

**Proibido nesta frente** (regra do dono, medida em 16/11): gerar geometria de foto
(TRELLIS/NeRF), mandar o dono medir, e "consertar" o visual de um corpo já aprovado sem
cota medida que justifique.

---

## 4. Pipeline (comando por comando)

1. **Ficha** → `conhecimento/fichas/<id>.md`: dims oficiais + URL da fonte + blueprint.
2. **Medir o blueprint** → px→m; gravar as 6 alturas de seção (piso, soleira, cintura,
   base do vidro, teto, coroa) no comentário do arquivo.
3. **Seções + loft** → `carrocerias-<id>.js` usando o construtor `tunel(secoes, ...)`
   (loop fechado, creases) de `carrocerias.js` — é o mesmo motor do EJ25.
4. **Rodas** → pneu aberto (2 anéis de flanco, sem tampa) + aro modelado (talão, lábio,
   raios, cubo, disco recuado), banda de metal ≥ 6% do Ø.
5. **Prova** → `arte/PROVA-<id>.html` com as 13 cotas; **verde = pode publicar**.
6. **Ponte com o jogo** → `carros/<id>.js` com `fonte` (sem `fonte` o carro NÃO é jogável,
   regra de 17/11) + `carro3d: "codigo:<id>"` + `comprimento` da ficha.
7. **GLB opcional** (para reuso fora do jogo) → exportar do grupo three.js; o GLB é
   *derivado* do arquivo de código, nunca a fonte.

---

## 5. Fila (19 carros sem corpo) — ordem decidida, sem perguntar A/B

Critério: (1) licença limpa primeiro (não perde trabalho), (2) arquétipo que já tem
régua, (3) o que o dono cobra na vitrine.

| # | carro | por quê agora | esforço |
|---|---|---|---|
| 1 | **ej25** (Impreza EJ25) | corpo **pronto e medido** — só ligar `codigo:` e dar ficha | 1 h |
| 2 | **bmw** E36 | CC-BY no disco: só medir, decimar e dar ficha | 3 h |
| 3 | **ls** Corvette C5 | CC-BY no disco | 3 h |
| 4 | **2jz** Supra mk4 | CC-BY no disco | 3 h |
| 5 | **ej22b** Impreza 22B | NC no disco → **corpo próprio** obrigatório | 1 dia |
| 6 | **audi** Quattro B2 | NC no disco → corpo próprio | 1 dia |
| 7 | **civic** Si | cupê 2 portas, régua clara | 1 dia |
| 8 | **vr6** Golf | hatch, régua clara | 1 dia |
| 9 | **opala** 3.8 | sedã grande (escopo BR) | 1 dia |
| 10 | **c10** 454 | picape — arquétipo novo | 1,5 dia |
| 11 | **lfa** | superesportivo, mesma família da 458 | 1 dia |
| 12 | **f1** 412 T2 | monolugar — arquétipo novo | 1,5 dia |
| 13 | **shovel** | moto — arquétipo novo | 1,5 dia |
| 14 | **busa** | moto esportiva | 1,5 dia |
| 15 | **trx** Quad | quadriciclo | 1 dia |
| 16 | **kohler** Kart | kart | 0,5 dia |
| 17 | **radial5** | avião radial 5 | 2 dias |
| 18 | **radial9** | avião radial 9 | 2 dias |
| 19 | **merlin** P-51 | avião | 2 dias |

**Total medido: ~20 dias úteis de 1 cargo** para as 19 carcaças. É o número que decide
se a frente é 1 cargo ou 2 — não é opinião.

---

## 6. Regras para a frente NUNCA parar (ordem do dono, 17/11)

- Nenhum item desta fila volta como pergunta A/B. A régua é a ficha; se a ficha não tem
  a cota, **o blueprint manda** e a fonte vai no comentário.
- Se a licença do modelo em disco for NC ou ausente: **não use** — o item vira corpo
  próprio. Não peça autorização.
- Se a prova der vermelho numa cota, corrija a malha e rode de novo; só sobe para o
  regente o que **contradiz a ficha** (ex.: blueprint e ficha discordam em >2%).
- Item concluído = arquivo + prova verde publicada + `carros/<id>.js` com `fonte`.
  Sem os três, o item continua aberto.
- Terminou um carro, pega o próximo da fila no mesmo turno.

---

## 7. EMENDA 17/11 05:35 — licença fora do escopo

Ordem do dono, textual: *"Esquece licença, agora é só eu e meu amigo jogando."*
O jogo é privado. Portanto:

- **Entra tudo o que está no host**: `ferrari.glb` (358.788 tri), `corvette.glb` (203.763),
  `bmw/scene.gltf`, `ls/scene.gltf`, `supra/scene.gltf`, `audi/scene.gltf`, `impreza/scene.gltf`.
- **Cai** a exigência de corpo próprio para os modelos NC (Audi B2, Impreza 22B) e o
  "não use" da §2. Os itens M5/M6 da fila antiga deixam de existir.
- **Fica tudo o mais**: régua medida (13 cotas), teto de **60k triângulos** para GLB
  importado (a Ferrari sozinha tem 358.788 — 6× o teto; decimar é obrigatório para 60 fps),
  8.000 tri para corpo em código, `fonte` obrigatória em `carros/<id>.js` (sem fonte o carro
  não é jogável) e prova publicada antes de fechar o item.
- **Fila nova**: primeiro ligar o que já existe (7 carros com corpo), depois modelar os 14
  que não têm carcaça nenhuma. Ordem na `ESTEIRA.md`, seção "EMENDA 17/11".
