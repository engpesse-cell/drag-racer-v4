# 27 — RODA DE MALHA REAL NO JOGO (corpo sem roda + aro + pneu)

Ordem do dono (21/11/2026, #geral): *"pega os carros que já baixamos no jogo e edita a malha
deles pra tirar a roda que já veio no carro... Tira a roda e coloca essa. Você também quer
criar os pneus separados pra colocar no aro."* e, na mesma rodada: *"o melhor 3D da ferrari
458 é o que tá no laboratório de inércia, o outro que parece feito com imagem pode excluir."*

## 1. Qual arquivo é qual (medido, 21/11)

| arquivo | malhas | tris | roda na malha? | uso |
|---|---|---|---|---|
| `ferrari-full.glb` | 51 | **358.788** | sim, em **24 nós nomeados** (`wheel*`, `rim_*`, `tire*`, `centre*`, `nuts*`, `brake*`) | laboratório de inércia + vitrine (`carro3d`) |
| `ferrari.glb` | 14 | 84.114 | fundida, sem nome | dinâmometro `index-app.html` (app.js) |
| `ferrari-opt.glb` | 14 | 84.114 | fundida, sem nome | **duplicata** — movida para `/root/lixo/ferrari-antigo/` |

O `-full` é o bom: 4,27x os triângulos do decimado e a roda separada por peça.
`ferrari.glb` **não** foi apagado porque `index-app.html` → `app.js` ainda o carrega
(`ferrari: { file: 'ferrari', draco: true }`); apagar derrubaria o dinâmometro.

## 2. Tirar a roda da malha — `pecas/tira-roda.py ferrari-full`

Modo "por nome": apaga o nó e mantém a matriz de cada um (`sc.graph[no]`) — nada de corte
por coluna, nada de adivinhar ilha.

- 24 nós removidos → **71.840 tris** (20,0% do carro); sobram **286.948**.
- Ficam `brakes` (pinças), `body`, `glass`, `chrome`, `trim`, `interior_*`, `steering_*`.
- Export cru: 11,94 MB → **1,05 MB** com `gltf-transform draco` (`models/ferrari-sem-rodas.glb`).
- Caixa do corpo sem roda: **min.y = 0,1164 m** (era 0 porque o pneu encostava o chão).
  É essa diferença que obriga a flag `assentado` (item 5) — sem ela o `bb.min.y` desceria a
  carroceria 11,6 cm e **enterraria o pneu**.

## 3. Pneu separado — `pecas/extrai-pneu.py ferrari`

Pneu é peça própria (nó `tire*` do `-full`), eixo convertido para Z, centrado no cubo.

| canto | medida de ficha | diâmetro normalizado | largura | furo/talão medido | tris |
|---|---|---|---|---|---|
| dianteiro | 235/35 R20 | **672,5 mm** | 232,4 mm | 545,2 mm | 1.200 |
| traseiro | 295/35 R20 | **714,5 mm** | 271,6 mm | 579,3 mm | 1.200 |

O pneu do modelo vinha 716 mm de diâmetro nos dois eixos; agora obedece a ficha (é ela que
manda na física: `roda: 0,335` na ficha do carro = 670 mm).

## 4. Aro casado com o pneu (correção de medida)

O aro extraído antes era normalizado pela ficha (542,0 mm externos, 20" + lip). Ao lado do
pneu real isso dá folga: o furo do pneu dianteiro mede **545,2 mm**, então um aro de 542 mm
entraria *para dentro* do talão (3 mm de vão visível). O aro é reexportado pela **mesma
escala do pneu**:

| eixo | aro externo agora | sobreposição com o talão |
|---|---|---|
| dianteiro | **529,5 mm** | 15,7 mm |
| traseiro | **562,6 mm** | 16,7 mm |

Sobreposição = o pneu cobre a borda do aro, exatamente como no modelo de origem.

## 5. Montagem no jogo

Posições do cubo medidas no modelo (metros, eixo do modelo; frente = **−Z** — provado pelo
freio dianteiro de 431 mm contra 405 mm no traseiro):

```
di (+0,950, 0,3362, −1,155)   de (−0,950, 0,3362, −1,155)
ti (+0,950, 0,3573, +1,496)   te (−0,950, 0,3573, +1,496)
```

- `rodas.js` → **`montaRodasMalha(grupo, cfg)`**: aro e pneu vêm de GLB (`/models/aros/...`,
  `/models/pneus/...`), cada canto com `rotation.y = ±90°` (face externa em +Z → lado do carro),
  disco de freio dentro do grupo (gira com o cubo, contrato do `CONTRATO-RODAS-GPT.md`).
- `pista.js` → modo `malha` + **`assentado`** (pula `m.position.y -= bb.min.y`).
- `jogo.js` → passa `assentado` e `rodas` da ficha (vitrine e corrida; adversário também).
- `carros.json` (ferrari458): `arquivo: ferrari-sem-rodas.glb`, `assentado: true`, `giro: 180`
  (o mesmo 180 da vitrine para o `-full`), `rodas.modo: "malha"` com aro/pneu/pos/meta.
- Cache-buster: `rodas.js?v=2`, `pista.js?v=2`, `jogo.js?v=14` em `carrega-jogo.js`.

## 6. Defeito achado e corrigido no caminho

A regex que esconde roda de fábrica era `/rim|wheel|tire|pneu|tyre/i` — **`trim` contém
`rim`**. No corpo novo (que não tem mais roda) ela escondia 4 malhas de acabamento:
`trim`, `steering_trim`, `carbon_fibre_trim`, `yellow_trim`. Corrigida para
`/^(rim|wheel|tire|tyre|pneu)/i` (ancorada no início). Depois: `escondidasDeFabrica: 0`.

## 7. Prova medida (`/var/www/bancada/_qa_roda_malha.html`)

Caminho real do jogo (three → GLTFLoader → `rodas.js` → `pista.js` + `carros.json`):

```
montadas: 4 · malhas por roda: 6 (pneu + 4 sub-malhas do aro + disco)
dianteiro: raio 0,3362 · 235/35 R20 · pneu minY −0,0001 · maxY 0,6715
traseiro:  raio 0,3573 · 295/35 R20 · pneu minY  0,0000 · maxY 0,7135
conjunto:  minY −0,0001 · comprimento 4,527 m · 1,5 s até tudo em cena
escondidasDeFabrica: 0 · erros de console: 0
```

Jogo `antigo.html` (smoke): sobe sem erro de JS, `__vitrine = {estado:'pedido', pronto:true}`,
carro montado a partir de `/models/ferrari-sem-rodas.glb`. O carro **chega sem roda** de
propósito (tutorial do fluxo: `montarRodas: save.rodas === 'original'`).

## 8. Repetir para outro carro

1. `pecas/tira-roda.py` → adicionar entrada em `CORTES` (corte por coluna) **ou** reusar
   `corta_por_nome()` se o GLB tiver a roda em nós nomeados (é o caso do `-full`).
2. `pecas/extrai-aro.py <carro>` — aro por canto, sem pneu.
3. `pecas/extrai-pneu.py <carro>` — pneu por eixo, diâmetro da ficha.
4. `carros.json` → `assentado`, `giro`, `rodas.modo = "malha"` com `pos`/`meta` medidos.
5. Provar em `_qa_roda_malha.html` (4 rodas, 6 malhas, pneu em y=0) antes de publicar.

## 9. Corvette C5 Z06 (21/11/2026) - segundo carro

O modelo e a placa do carro no jogo sao `corvette_z06` (LS7 505 cv), mas o `corvette-full.glb`
nao tem borracha: a roda do modelo e so aro (barrel preto + face + tampa). Por isso o pneu aqui
saiu **gerado**, nao extraido.

```
pecas/corta-subarvore.py corvette-full.glb corvette-sem-rodas.glb \
  che_corvettez06_02_wheellf,che_corvettez06_02_wheellf01,che_corvettez06_02_wheellf02,che_corvettez06_02_wheellf03
pecas/gera-pneu.py corvette di 265/40R17
pecas/gera-pneu.py corvette te 295/35R18
```

- 4 subarvores de roda cortadas: 28 malhas, 19.286 tris (9,5% do carro); corpo 1,76 MB Draco
- pneu gerado da medida da ficha: 643,8 mm (265/40 R17) e 663,7 mm (295/35 R18)
- aro do modelo 17"/18" reescalado para casar com o talao do pneu: 447,8 mm e 473,2 mm
- cubo medido no modelo: di (±0,7728 · 0,3219 · +1,3215) te (±0,77 · 0,3318 · −1,2489);
  nariz em +Z (farois em z=+1,88, lanternas z=−2,0) -> `giro` 0
- cubo na altura do raio do pneu -> pneu em y=0 nas quatro rodas
- QA no caminho real (`Pista.montaCarro`): 4 rodas · pneu minY 0,000 · 283 malhas em cena ·
  6,4 s · 0 erro de console · 0 roda de fabrica escondida

### Portoes que apareceram

1. **Face do aro para dentro.** O aro traseiro 18" veio com os raios virados para o lado do
   freio. Girar 180 em Y e reconstruir a cena (`trimesh.Scene()` + `add_geometry`) - nunca editar
   a geometria e reexportar por cima do no original: `Scene.apply_transform` devolve copia e o
   glTF sai com transformacao dupla, diferente do que o trimesh mede. A medida que vale e a do
   consumidor (three.js): raycast do lado de fora contando onde cai a face dos raios.
2. **Aro preto no jogo.** O material herdado do modelo (`metal_rgh`) tem metalness alto e nenhum
   mapa de ambiente: metal sem ambiente renderiza preto. Reescrever para o padrao `aro_forjado`
   (0,62 / 0,64 / 0,67 · metal 0,85 · rough 0,35).
3. `garagem-preview.js` nao le `carroceria`; a montagem acontece em `Pista.montaCarro` (a
   garagem mostra so a ficha).

Pendente: BMW 17" (corpo cortado + pneu + entrada no `carros.json`) e Supra `2jz-opt`.

## 10. ALTURA CORRETA DO CARRO E SUSPENSÃO (21/11 — ordem do dono)

Ordem textual do dono: *"Não esquece da questão da altura correta do carro e suspensão"*.
Regra que saiu daí: **a altura total do carro tem de bater com a ficha de fábrica**, e quem
manda no piso é o PNEU (contato em y = 0), nunca o bb.min da carroceria.

### 10.1 Por que o carro estava "levantado"
Os GLB de origem foram modelados com o **cubo da roda na altura do raio do pneu real**
(Corvette: 0,3219 m dianteiro / 0,3318 m traseiro; Ferrari: 0,3362 / 0,3573 m), mas a carroceria
vinha na posição do modelo. Ao montar o pneu de medida real, o conjunto ficava com a **altura
total do modelo**, maior que a de fábrica:

| Carro | altura antes | altura de fábrica | diferença |
|---|---|---|---|
| Corvette C5 Z06 | 1,271 m | **1,216 m** | +55 mm |
| Ferrari 458 | 1,234 m | **1,211 m** | +23 mm |

### 10.2 O conserto: `corpoY` (desce SÓ o corpo)
Campo novo em `carros.json` → `carroceria.corpoY` (metros, negativo desce).
Em `pista.js` (`montaGLTF`) o offset é aplicado nos **filhos do nó raiz da carroceria**, nunca em
`m`: as rodas são penduradas em `m` logo abaixo, e descer `m` faria o pneu afundar no chão
(medido: `pneuMinY = -0,055`, ou seja 55 mm de pneu enterrado — erro que apareceu no 1º teste).

| Carro | `corpoY` | altura final | ficha | folga do chão | pneu |
|---|---|---|---|---|---|
| Corvette C5 Z06 | −0,055 | **1,216 m** | 1,216 m ✔ | 103 mm | y = 0,000 ✔ |
| Ferrari 458 | −0,025 | **1,209 m** | 1,211 m ✔ (−2 mm) | 91 mm | y = 0,000 ✔ |

Medido no caminho real (`_qa_roda_malha.html` + `Pista.montaCarro`), não em viewer isolado:
`montadas: 4`, `pneuMinY: -0.000`, `escondidasDeFabrica: 0/1`, jogo com **0 erro de console**.
O mesmo `corpoY` foi passado em `jogo.js` (as duas montagens) e em `montagem.html` (QA).

### 10.3 Suspensão
A mola/amortecedor do jogo continua vindo da ficha (`massa`, `entreEixos`, bitola). O que mudou
foi só o assentamento visual do corpo. A **caixa de roda do modelo do Corvette é maior que o pneu**
(arco sobrou ~1,5× o flanco): é defeito de modelagem do GLB, não de altura — por isso a escolha de
ancorar na **altura total de fábrica**, que é o número que o dono consegue conferir na ficha.
