# ESTEIRA — o que cada cargo faz agora

## ►►► REGRAS DO DONO (21/11/2026, valem para TODOS os tópicos e cargos deste servidor)

1. **MESMO CORE, SEMPRE.** Toda alteração entra em `/var/www/bancada` (o build que a capa e o
   `antigo.html` carregam). Proibido criar link novo, `*-v2.html`, cópia paralela ou "versão de teste"
   na web para mostrar serviço. Mudou o core → bump de cache-buster no arquivo que o carrega.
2. **ANTES DE EXECUTAR, OLHAR SE JÁ TEM AÇÃO EM ANDAMENTO.** Outro tópico/cargo pode estar no mesmo
   arquivo. Conferir antes de editar: `ps aux | grep -E "bancada|glbshot|studio_shot"` e o **valor real**
   do cache-buster (`grep -o "pista\.js?v=[0-9]*" carrega-jogo.js`) — não presumir a versão que você
   deixou, ela pode ter sido bumpada por outro cargo (medido hoje: eu supunha `v=116`, o arquivo estava
   em `v=120`). Editar em cima do estado real, nunca do lembrado.
3. **Lição que já custou retrabalho:** quando o `sed` de versão não casa, o número mudou — ler o arquivo
   antes de aplicar. `sed` que não casa é informação, não erro a ignorar.

## ►►► FRENTE 21/11 (dono, #geral) — MOTOR COM DADOS PRÓPRIOS + ESCADA DE STAGE (doc `29-MOTOR-DADOS-PROPRIOS-E-STAGE.md`)

**Ordem do dono:** "o motor tem que ter seus próprios dados separados, porque o jogador também pode fazer
upgrade de motor, tipo um stage 4".

**O que já está de pé (medido em Node, 21/11):** `motores.json` tem **28 motores** com dado próprio
(3 pilares bore/stroke/rod, curva, corte, idle, massa, `mr`, `node`, preço, nível); `pecas/gera-motores.py`
gera `pecas/motores.js` (global `MOTORES`); `pecas/catalogos.js` monta o slot `motor`; `pecas/index.js`
instala. Prova do número: slot `motor` = **4 itens sem o registro / 32 com o registro**.

**Portão:** motor é **item com dado próprio**, não propriedade do carro. Ficha do carro = massa, tração,
câmbio, pneus, aero, geometria. Curva, corte, idle, cilindrada e som = motor.

**Fila, nesta ordem:**

| # | item | dono | critério medido |
|---|---|---|---|
| G1 | carregar o registro no jogo (nenhum script carrega `pecas/motores.js`; `window.MOTORES` é `undefined` no ar) | Engenheiro de Física | slot `motor` com **32** itens em produção; 0 erro no console |
| G2 | ficha do carro aponta o motor: `motor: '<id>'` obrigatório; `curva/corte/idle` saem da ficha | Engenheiro de Física | **0 fichas com `curva:` próprio** (hoje 8 de 10); ET de fábrica ±0,02 s nos 10 carros |
| G3 | escada de **stage 1→4** por motor em `motores.json` (`stages[]` com curva/corte/massa/preço) | Engenheiro de Física | 4 degraus por motor; stage 1 = fábrica; cv e Nm crescendo, ET caindo (re-medido) |
| G4 | tela de PREPARAÇÃO vende motor como item: cv/Nm/corte/nível/preço, 1 clique | Diretor de Arte | 32 motores listados com os 5 campos |
| G5 | trocar motor troca **som e 3D** (`mr`, `node`) | Designer de Som | `m_merlin` num Corsa troca o `.mr` e não quebra o 3D (0 erro) |

**Higiene:** `ls7_cam` em `pecas/catalogos.js:31` tem campo morto `efecto: 0` (typo espanhol) — fora.

## ►►► FRENTE 21/11 (dono, pistas e cenários) — 3 PISTAS = 3 MUNDOS (doc `28-CENARIOS-E-PISTAS.md`)

**Decisão do regente (medida, não opinião):** os 3 cards de pista hoje são **1 mundo com filtro de cor**.
Prova no build no ar: `rota66` e `aeroporto` dão **os mesmos 142 draw calls / 437.959 triângulos**; muda só
`exposure 1,00 → 1,15` e a cor de neblina/sol/chão (`Cenario.pista`, `cenario.js:431-453`). A escolha de pista
não cria 1 m² de cenário.

**Portão novo (reprova item, não negocia):** pista que só recolore **não conta como pista**. Cada card tem de
entregar geometria própria (perfil, piso, beira) e caber no orçamento **≤ 160 draw calls / ≤ 450 mil triângulos**
(hoje: 142 / 437.959).

**Fila, nesta ordem:**

| # | item | dono | critério medido |
|---|---|---|---|
| C1 | Rota 66: acostamento de cascalho, remendos/juntas no asfalto, mourão a cada 6 m nos 30 m de borda | Diretor de Arte | ≥ 1 marca a cada 50 m; calls ≤ 150 |
| C2 | ligar as **4 pranchas pintadas** que já existem (`cenario-noite/dia/entardecer`, `pista-chuva`) ao card de pista, em vez do `?cen=` escondido | Diretor de Arte | cada card baixa a prancha certa; 0 órfã |
| C3 | **Aeroporto de verdade**: concreto, pista mais larga, luz de borda embutida a cada 30 m, hangar ao longe, piso molhado | Diretor de Arte | geometria ≠ Rota 66; +≤ 15 calls |
| C4 | **Litoral de verdade**: guard-rail de um lado, talude do outro, mar só no horizonte baixo, juntas no asfalto | Diretor de Arte | geometria ≠ Rota 66; +≤ 15 calls |
| C5 | **matar o mundo duplicado**: `moto-v4.js:191` (600×16 m, 3 faixas) e `cenario.js` são o MESMO deserto em dois arquivos → moto passa a chamar `Cenario`, freeway vira perfil (largura/faixas parametrizadas) | Engenheiro de Física | 1 construtor só; moto sem regressão (0-100 em 3,05 s) |
| C6 | camada de **pista molhada** (reflexo + spray) reusável nas 3 pistas | Diretor de Arte | ≤ +3% de triângulos |
| C7 | som do lugar por pista (areia, concreto molhado, vento de talude) **por baixo** do motor | Designer de Som | motor sempre ≥ 6 dB acima da ambiência |

**Achado de som no build no ar (21/11):** console solta **`es_load falhou: compile failed`** duas vezes no
boot (`som:worker` e `som:carrega`). Pode ser limitação do headless — o cargo de som prova em navegador real
antes de qualquer conclusão. Se for real, é o produto (som) falhando no caminho do jogo.

**Rota 66 não é cenário a fazer: é o que está no ar.** HDR CC0 ok, areia com grão, morros/buttes, beira
instanciada em 7 peças (mourão 80, poste 8, cruzeta 8, cacto 8 + braço 16, mato 40, pneu 12), poeira 24,
trânsito GLB (`sedan-sports.glb ok`) e 1.145 m de asfalto (L0 −45 → L1 1100). O que falta nela é C1.

**A pista do modo moto já foi trazida** — `cenario.js:3`: "PORTE DIRETO do cenário que existia no modo moto
(moto-v4.js, linhas 88-392)". Junto vieram os quatro ajustes visuais daquela versão: guard-rail deixando de
renderizar preto (faltava env map), asfalto que sumia no fim da reta, a faixa laranja chapada de céu e a
grama cinza que não lia como Rota 66. O que sobrou foi a **cópia** em `moto-v4.js` → item C5.

## ►►► FRENTE 21/11 (dono, #geral) — RODA DE MALHA REAL NO JOGO: FERRARI 458 + CORVETTE Z06 (FEITOS; fila: BMW 17", depois Supra)

**Corpo sem roda + aro original + pneu separado, no 3D que o dono aprovou** (`ferrari-full.glb`,
358.788 tris, o do laboratório de inércia). Código: `pecas/tira-roda.py`, `pecas/extrai-aro.py`,
`pecas/extrai-pneu.py`, `rodas.js` (`montaRodasMalha`), `pista.js` (modo malha + `assentado`),
`carros.json`, `jogo.js`. Doc: `conhecimento/27-RODA-DE-MALHA-NO-JOGO.md`.

Medido: 24 nós de roda apagados = **71.840 tris (20,0%)**, corpo 11,94 MB → **1,05 MB** Draco.
Pneu pela ficha: **672,5 mm** (235/35 R20) e **714,5 mm** (295/35 R20), furo 545,2/579,3 mm.
Aro reescalado para casar com o talão: **529,5 / 562,6 mm** (antes 542 = 3 mm de vão).
Prova no caminho real do jogo: **4 rodas, 6 malhas cada, pneu em minY 0,000, 1,5 s**, 0 erro.
Portão achado: regex `/rim/` escondia `trim`, `steering_trim`, `carbon_fibre_trim`, `yellow_trim`
→ corrigida para `/^(rim|wheel|tire|tyre|pneu)/i` (escondidas agora: 0).

**Corvette C5 Z06 (mesmo dia):** o modelo **não tem borracha** (roda = só aro), então o pneu foi
**gerado** da ficha: `pecas/gera-pneu.py corvette di 265/40R17` (643,8 mm) e `te 295/35R18`
(663,7 mm). Corte do corpo por **subárvore** de nó (`pecas/corta-subarvore.py`): 4 raízes
`che_corvettez06_02_wheellf*` = 28 malhas / **19.286 tris (9,5%)**, corpo 1,76 MB Draco.
Cubo medido: di (±0,7728 · 0,3219 · +1,3215) te (±0,77 · 0,3318 · −1,2489), nariz em +Z → `giro` 0.
Prova no caminho real: **4 rodas, pneu minY 0,000, 6,4 s, 0 erro**. Dois portões: aro traseiro com
a face para dentro (girar 180° e **reconstruir a Scene** — nunca reexportar por cima do nó original)
e material herdado `metal_rgh` sem ambiente → aro preto no jogo (rescrito para `aro_forjado`).

**ALTURA E SUSPENSÃO (cobrado pelo dono, 21/11) — FEITO:** campo `corpoY` em `carros.json`
(desce SÓ o corpo, nunca as rodas) → altura total passa a bater com a ficha de fábrica:
**Corvette 1,271 → 1,216 m** (−0,055) e **Ferrari 1,234 → 1,209 m** (−0,025), pneu em y = 0,000,
0 erro de console. Doc `27-RODA-DE-MALHA-NO-JOGO.md` §10.

**FAMÍLIA DE AROS DE FÁBRICA C5 2004 (prancha que o dono mandou do grupo C5 Corvette):** o aro do
modelo é o **Z06 de 10 raios** (item "Z06 ALUMINUM WHEEL" da prancha) — confere; o catálogo dizia
"5 raios largos" e foi corrigido. Entraram no catálogo: base alumínio 17×8,5 ET58 / 18×9,5 ET65
(245/45 R17 + 275/40 R18), magnésio 5 raios finos, high-polished e as Comemorativas; a
**Z06 Commemorative polida** é a MESMA malha extraída com acabamento polido (`pecas/faz-polido.py`).

Próximo: BMW 15" (ficha 7J ET47 + 205/60 R15), depois Supra. Pendência achada: `carros.json` do
`corvette_z06` roda a ficha do **C6 Z06 (LS7 7.0, 512 cv)** num corpo de **C5** — trocar pela do
LS6 5.7 (405 cv / 542 Nm, T-56, final 3,42).

## ►►► FRENTE 21/11 (dono, #versão-motos) — VERIFICADOR FOTO REAL x MALHA 3D (FEITO)

**Portão de qualidade do acervo 3D: malha só entra no catálogo passando no laudo.**
Código: `/root/verifica3d/verifica.py` + `/root/glbshot/verifica.html` + `/root/verifica3d/laudo.py`.
Doc: `conhecimento/23-VERIFICADOR-FOTO-3D.md`.

Medido (Corvette C5, foto real): pose achada yaw 33°/pitch 2°, IoU 0,597, comprimento −0,28%,
largura +9,36%, altura −8,17% → **nota 60,8 REPROVADO**. Discriminação provada: mesma foto contra
a malha da Ferrari → **nota 42,7** (e IoU igual, 0,599 — silhueta não distingue; **a ficha é o portão**).

Custo do verificador: **zero** (Playwright + swiftshader, sem GPU), ~2 min de CPU por peça.
Placa de geração segue **parada** (4 pods EXITED, saldo Runpod US$ 1,957).

## ►►► FRENTE 21/11 (dono, #versão-motos) — 3 FRENTES: CARROCERIA / ARO / PNEU (FEITO)

**No ar na bancada, não no navegador ainda.** Código: `pecas/rodas-catalogo.js`,
`pecas/montagem.js`, `pecas/teste_rodas.js`, `pecas/teste_montagem.mjs`.
Doc: `conhecimento/22-PECAS-3-FRENTES.md`.

Regra: **dado manda, malha obedece** — a malha (placa) é visual, a ficha (PCD, cubo, ET, aro,
largura, massa, composto, mu, vida) manda na física. Por isso peça gerada com erro de medida não
quebra o carro.

Medido (física real, Ferrari 458, eixo traseiro):
- **Pneu é o item**: 8,00 s (rua econômico) → 4,06 s (slick) = **3,94 s**. Custo/km 0,035 → 5,30 (151x).
  A 60% de vida o econômico perde 0,95 s, o slick 0,59 s.
- **Aro não mexe 0-100**: 21,4 kg → 20,1 kg (magnésio) dá **5,87 s igual**. Valor de aro = estética,
  encaixe e massa não suspensa. Nunca vender aro por tempo.
- **Furo barra antes de tudo**: Ferrari 5x114,3 x Porsche 5x130 = não entra; com adaptador de 22 mm
  o ET cai 57→35 e a roda fica 23 mm para fora (raspa).
- **Placa**: 29 peças ≈ 12 min ≈ **US$ 0,032** (A5000 US$0,16/h, 25 s/peça) = 42x mais barato que
  Tripo (US$1,35/moto). Pneu NÃO se gera: toro em código, medida exata, custo zero.
- **Cuidado**: `I_roda` neste núcleo é anti-patinagem (I=1 → 7,86 s; I=20 → 5,81 s). Massa de roda
  entra por `massa` (delta contra o jogo de fábrica), nunca por `I_roda`.
- Correção de conta: massa da ficha já inclui rodas → delta 0 kg na Ferrari de fábrica (antes inflava +17,6 kg).

## ►►► FRENTE 21/11 (dono, #versão-motos) — MODO MOTO NO V4: NO AR

**Estado: jogável e no ar** em `https://bancada.listerfy.com.br/antigo.html` → botão **MODO MOTO**.

- Runner: `/var/www/bancada/moto-v4.js` (motor, física, cenário, HUD, rival) +
  `/var/www/bancada/moto.js` (moto 3D, trânsito, queda/lean) +
  `/var/www/bancada/moto-online.js` (multiplayer pelo servidor `/rt`).
- Moto: **Suzuki Hayabusa 3ª geração** — bore 81 × curso 65 mm, 1340 cc, primária 1,596,
  final 18/43, 6 marchas, pneu 190/50ZR17 (raio 0,3112 m), 264 kg + 80 kg de piloto.
- **Medido no navegador (21/11):** 0–100 em **3,05 s**, 0–200 em **7,1 s**, máxima **297 km/h**,
  1ª a 9.970 rpm, 3ª a 10.770 rpm — casa com a ficha de fábrica.
- **Som real:** `.mr` da Hayabusa → `motor_worker.js` → AudioWorklet. Provado com
  `ctx: running`, **348 blocos**, RMS **0,124** acelerando contra **0,036** na lenta.
- **Multiplayer provado** com dois clientes (servidor `/rt`): convite, aceite, `race_start`,
  `tick` nos dois sentidos e rival a 1388 m de GAP.
- Pendente: placar de 26 pilotos e voltas (o `/rt` é duelo 1x1), cockpit desenhado (o tanque
  hoje é uma peça lisa), som de vento/pneu.

Referência dissecada: `21-REFERENCIA-LOWSIDE-V0.8.md` (reel `Df7Y1cap4Yk`, LOWSIDE ALPHA v0.8).


## ►►► FRENTE 20/11 (dono, #versão-motos 19:0x) — TRIPO AI: ROTA DE MODELAGEM DEFINIDA

Dono mandou o reel `Df4UTYTlwSl` ("passa patrocinado toda hora, acho que pode resolver nossa questão da
modelagem"). É **Tripo AI** (Agentic Canvas + Smart Mesh P2.0 + AI 3D Lab), post de **afiliado**
(@brasziw, "código na bio, 500 créditos + 60% off"). Doc: `conhecimento/20-REFERENCIA-TRIPO-3D.md`.

**Veredito: resolve metade — a barata.** Asset "cara de jogo" ≈ 90-100 créditos ≈ **$0,90-1,00**
(image→3D 20-30 + Smart Mesh +65 + PBR 5); Pro $20/mês = 3.000 créditos ≈ 30 assets/mês; saída **GLB**
entra direto no three.js. Mas o próprio anúncio diz, aos 01:02: **"escala e colisão eu ainda ajustei na
mão"** — e gerador imagem→3D devolve **casca fechada, sem interior**, que é exatamente a nossa lacuna
(`cameras.js:216-227`).

**Divisão de trabalho:**
- **Tripo paga:** props de cenário, os 9 veículos de tráfego, carenagens/peças do kit de cockpit e o
  desenho de uma moto nossa. 34 assets ≈ 3.400 créditos ≈ 1 mês de Pro.
- **Tripo não faz:** veículo do jogador (precisa bater com a ficha real: entre-eixos, bitola, massa,
  hardpoints) — segue por **foto real medida + TRELLIS na placa**; e cockpit/POV segue por peças
  separadas ancoradas na câmera.
- **Free tier = bancada, não produção:** 200 créditos ≈ 2 assets, 1 tarefa por vez, modelo público no
  gallery (restrição operacional, não de licença). Serve para medir topologia antes de assinar.
- **Licença comercial está fora da análise** (regra do dono, 20/11 19:2x) — decide-se por técnica e custo.

**Sobe ao dono (gasto):** $20 para 1 mês de Pro. Sem o OK, nada é gerado (`gasto-de-saldo-em-producao`).

## ►►► FRENTE 20/11 (dono, #versão-motos 17:2x) — REFERÊNCIA LOWSIDE (moto): o que copiar

O dono mandou o reel `instagram.com/reel/Dfutd5Zp4_2/` (@racesimcentral, jogo **LOWSIDE**, Steam
5493460, build `ALPHA V0.7D`). Dissecação completa, com número: **`conhecimento/19-REFERENCIA-LOWSIDE-MOTO.md`**.

Medido no arquivo (1280×720, 279 s, baixado em `/root/reel_moto/`): **4 min 24 s de um take só, sem
corte**, câmera de guidão, 26 pilotos na pista (P10 → P2 → P4 → P3 no placar), tráfego de verdade
(ônibus escolar, carros, carreta), retrovisores com moto da IA atrás. HUD: painel `6 GEAR · 215 MPH ·
n LAP`, placar `P/RIDER/GAP` + `LEADER/PLAYER`, inclinação `FALL 46° LEAN n°`.

Duas brechas medidas no original:
- **Áudio é trilha**: 400–414 Hz constante em 58 de 60 janelas de 1 s, RMS ±0,5 dB, envelope com
  período de 1,0 s. Zero narração (única fala: "RaceSim Central is sponsored by Simcraft", 4:30).
  **Não há som de motor seguindo o giro.**
- **Painel congela**: 215 mph em 10 de 12 amostras (10 s a 230 s), marcha 6 em todas, enquanto a volta
  sobe 1→3. A peça vende IA, não física.

Nossa lacuna, com linha: `cameras.js:216-227` — cockpit existe mas **a casca do GLB não tem interior**
(câmera rente ao para-brisa, vidro escondido); `painel` (`cameras.js:170-176`) é plano externo, não POV.
**Hoje o nosso POV não tem máquina dentro do quadro** — nem painel, nem retrovisor, nem guidão.

| # | Onda | Item | h | estado |
|---|---|---|---|---|
| M1 | 1 | **Kit de cockpit de moto** (tanque + guidão + 2 retrovisores + cluster + indicador de inclinação) ancorado na câmera, mesh separado do GLB da moto | 8 | aberto — não cavar interior no GLB |
| M2 | 1 | **Indicador de inclinação** na tela (`FALL nn° LEAN nn°` + leque de linhas, vermelho no limite) lendo o estado da física | 3 | aberto |
| M3 | 2 | **Tráfego como obstáculo** na pista (ônibus/caminhão/carro na mesma faixa), reusando os 9 veículos do acervo | 6 | aberto |
| M4 | 2 | **Placar com GAP e melhor volta** já existe no HUD novo — conferir se mostra `LEADER/PLAYER` como no original | 2 | aberto |
| M5 | 3 | **Prova de som**: POV da moto com motor por camadas (RPM real) — o oposto do original, que é trilha | 4 | aberto |

Regra que sai desta referência: **nada de trilha no lugar de motor** (o som é o produto) e **nada de
velocidade cravada no painel** (skill `trem-de-forca-em-jogo-de-corrida`).

**REA (dono, 20/11, "joga e faz reverse engineering"): bloqueado — não existe build.** Steam API:
`coming_soon: true`, `demos: null`, `packages: null`; SteamDB `prerelease`. Sem demo, sem playtest, sem
itch. O único artefato entregue é o vídeo → REA black-box sobre o vídeo (doc 19 §8), e `rea doctor`
mostra `healthy: false` (sem Ghidra/IDA/jadx; rota JS/WASM funciona). **Vigia no ar:** cron
`13b6fc540d8a`, 6 h, silencioso — quando existir build ele fala e o REA roda no mesmo turno.

## ►►► FRENTE 18/11 (dono, #telas 05:1x) — REFERÊNCIA: SENTIDO DE VELOCIDADE (2 vídeos, 25 min)

O dono mandou no `#telas` o link `yt-shorts-dl.com` + **dois áudios de 12–13 min** (transcritos em
`/tmp/a1.txt`, `/tmp/a2.txt`): o mesmo dev construindo um jogo de corrida com câmera **dashcam** em UE5.
Doc completo: **`conhecimento/18-REFERENCIA-VELOCIDADE.md`**.

O que o vídeo ensina como "o que todo jogo de corrida esquece": **FOV que abre com a velocidade**,
**tremor/micro-jitter por velocidade E giro**, **motion blur**, **grão/artefato de câmera**, partículas
na lente, vento, e consequência real (sem consequência não há sensação de velocidade).

Nosso estado medido (`/root/arrancada`): FOV **constante por plano** (`cameras.js:164-214`), tremor só
de **evento** — largada 1,0, troca 0,22 (`jogo.js:1082,1204`) —, **0** motion blur, **0** passe de
pós-processo no projeto, "vento" do som é rolagem a 190 Hz e −52 dBFS (`som-worklet.js:285,532`).

| # | Onda | Item | h | estado |
|---|---|---|---|---|
| V1 | 1 | **Som de vento** (banda de ar 420–6.500 Hz, ganho em v², rajada) | 3 | **feito no repo 18/11, NÃO publicado** — medido em `qa/banco_vento.js`: 200 km/h −52,3 → **−18,2 dBFS**, ar **+12 dB** sobre o grave, mix pico 0,530 sem clipar, +0,23 ms/bloco. Falta o ouvido do dono para subir |
| V2 | 1 | Tremor contínuo por giro + velocidade (lado 1–2 mm, cockpit 4–6 mm), separado do evento | 3 | aberto — mexe só em `cameras.js`, não toca enquadramento |
| V3 | 2 | FOV que abre na POV/cockpit (+8° a 200 km/h) | 2 | aberto — **proibido no plano `lado`**: os 15,03° são o enquadramento eleito (carro a 43,7%) |
| V4 | 2 | Partículas na lente (poeira/graxa acima de 80 km/h) | 4 | aberto — reusa o pool de 2.000 de `particulas.js` |
| V5 | 3 | Grão + vinheta + artefato (primeiro passe de pós-processo do projeto) | 8 | aberto |
| V6 | 3 | Motion blur radial por velocidade | 8 | aberto — depende do V5 |


## ►►► FRENTE 18/11 (dono, #telas 04:0x) — TURBO: física de verdade + som de turbo

Pedido: *"não tem como pesquisar a física por trás de uma turbina, todas as variáveis, e criar os
parâmetros? E o som: a turbina enchendo, o apito quando solta — o que o GPT sugere?"*
Doc completo: **`conhecimento/TURBO-FISICA-E-SOM.md`** · consulta bruta ao gpt-6.2-sol:
`conhecimento/TURBO-FISICA-E-SOM-GPT.md` · modelo rodando: `qa/modelo_turbo.py` ·
demo de som: `qa/turbo_demo.wav`.

Já medido:
- engine_sim **não tem turbo**; a admissão puxa de **1 atm/25 °C fixos** (`/root/esim-os/src/
  intake.cpp:87,93`). Desbloqueio = 3 linhas (P/T a montante variáveis). O resto o motor já faz.
- Modelo em JS calibrado: **365 Nm @ 3200** (alvo 363, +0,5%) · **265 cv @ 6000** (alvo 280, −5,3%)
  · threshold 2500 rpm · boost pleno 3000 · spool 90% em **0,58 s** a 3000 rpm.
- Inércia do eixo corrigida pelo GPT: 2,0e-5 kg·m² (eu tinha 1,6e-4 → spool 4,64 s, 8× errado).

| # | Onda | Item | h | estado |
|---|---|---|---|---|
| T1 | Turbo | pass de som: assobio + sopro + descarga/surge no barramento do som | 4 | **feito 18/11** — `som-worklet.js` (camadas) + `som.js` (`Som.turbo()`, `Som.surge()`); prova em `qa/banco_turbo.js`: assobio 1922 Hz a 115 mil rpm (esperado 1923, 0,05%), varre 1424→1922 Hz, 1 descarga por soltada, 0 sem boost, boost 90% em 1,2 s, custo 0,28 ms/bloco (10% do orçamento) |
| T2 | Turbo | patch de P/T a montante no `intake.cpp` + rebuild wasm + prova de MAP | 6 | **feito 18/11** — `intake.h/.cpp` + `es_set_inlet(p_pa,t_c)` em `esim_web.cpp` e no EXPORTED_FUNCTIONS; publicado (md5 no ar = local). Prova NO AR (`qa/chk_wasm_ao_vivo.py`): es_load=1, MAP 1,014 -> **2,066 bar** com admissão a 206325 Pa/50 °C (comando +1,04, medido +1,052). Densidade do plenum 1183 -> **1978 g/m³** (+67%, bate com a teoria ±1%). **Torque pelo dinamômetro não é confiável** (±47 Nm no servo) — calibrar em T5 |
| T3 | Turbo | volume de carga 4 L + intercooler + wastegate 0,055 kg/s + contrapressão devolvida | 12 | aberto |
| T4 | Turbo | ligar assobio/sopro ao w do eixo e descarga ao pé fora (sem sinal provisório) | 6 | aberto |
| T5 | Turbo | aceite + **calibrar torque com protocolo de freio fixo** (servo do dinâmica dá ±47 Nm) | 8 | aberto |
| T6 | Turbo | **combustível como variável**: consumo = ar/12,5 (física), tanque de prova de 8 L, HUD em litros e %, pane por falta sob boost (lean -> detonação) | 8 | aberto |
| T7 | Turbo | **nitro**: garrafa N2O soma O2 (1 kg N2O ~ 1,55 kg de ar), exige enriquecimento; sem combustível = motor quebra | 6 | aberto |

## ►►► FRENTE 18/11 — ORDEM DO DONO: "voltar à força total pro jogo, tudo 100% encaixado"

Áudio dado como **resolvido pelo dono**. Consulta ao GPT (gpt-6.2-sol, 18/11 00:40) em
`conhecimento/ESTAGIO-JOGO-GPT.md`; pedido em `conhecimento/PEDIDO-ESTAGIO-JOGO-GPT.md`.
**Estágio medido pelo GPT: 40% de 100 · faltam 44 h-pessoa** (±25%) para "1 carro jogável ponta a
ponta". Frota cancelada: **Oráculo executa direto**, na ordem abaixo.

**Defeitos medidos hoje no build no ar (Playwright 1440×900, 0 pageerror):**
1. Câmera `LADO`: poste atravessa a carroceria e o carro sai de quadro pela esquerda (carro ~9%
   do quadro). Prova: `conhecimento/estado18/boot-183s.png`.
2. Loja: **6 de 9 carros com `NULL HP · NULL NM`** (bmw, audi, ls, 2jz, lfa, corvette z06).
3. Loja escreve "preparação ainda não tem peça publicada" — **catálogo tem 6 slots × 18 peças**
   com preço novo/usado e efeito medido, publicado em `/pecas/`. É ligar, não criar.
4. Dinamômetro não desenha a curva ("não exposta pela API") e escreve `MARCHAS: —`.
5. Ranking/Perfil vazios: carteira não é alimentada pelo resultado.

| # | Onda | Item | h | estado |
|---|---|---|---|---|
| 1 | 1 Corrida (16 h) | Câmera lado + enquadramento largada→chegada | 5 | aberto |
| 2 | 1 | HUD/controles: toque, teclado, rotação | 3 | aberto |
| 3 | 1 | Carteira+entrada+prêmio+persistência (1 crédito por corrida) | 6 | aberto |
| 4 | 2 Preparação (12 h) | Catálogo→compatibilidade→compra→instalação no EJ25 | 6 | aberto |
| 5 | 2 | Tela loja: 6 abas, novo/usado, efeito, estados de compra | 5 | aberto |
| 6 | 3 Capítulo (16 h) | Fases+rival+chefe+desbloqueio (schema do GPT, 2 fases 402 m) | 6 | aberto |
| 7 | 3 | 4 retratos ligados (Elena pré, Marco loja, Alex duelo, Maya final) | 5 | aberto |
| 8 | 3 | Pós-prova: prêmio, próximo objetivo, voltar à preparação | 2 | aberto |
| 9 | 3 | Som: prova em aparelho real (headless não inicializa AudioContext) | 1 | aberto |
| 10 | 3 | QA aceite celular+desktop: derrota, recarga, instalação | 5 | aberto |

**Fora do escopo desta semana (decisão do GPT, não reabrir):** outros carros, 6 contextos
restantes, 201/804 m, μ por superfície, curva completa no dinamômetro, fotos de peça, pistas 3D
por cidade, ranking online, cinematics.

## ► PORTAO 15h (Brasília 15:00, servidor 19:00) — build NO AR `https://bancada.listerfy.com.br/`

Medido por Playwright 1440×900 no build publicado (não no lab). Comandos e imagens em
`conhecimento/portao15/`.

| # | Item | Resultado | Número |
|---|------|-----------|--------|
| 1 | HTTP raiz + md5 vs `/root/arrancada/index.html` | **PASS** | 200 · md5 `837ff3af2dd37a3b86147728abe510d4` nos dois · 33.245 B |
| 2 | Telas existem e alcançáveis por clique | **PASS** | 9/9 (menu, garagem, dino, loja&preparação, pré-corrida, corrida, resultado, ranking, perfil) · todas `w=1440 h=900 on=true` · "oficina" não é tela própria: é **LOJA & PREPARAÇÃO** + botão PREPARAÇÃO na garagem |
| 3 | `pageerror` no fluxo inteiro | **PASS** | 0 em 6 execuções (boot→ENTRAR→6 ambientes→corrida→resultado) |
| 4 | Carro em cena | **FAIL parcial** | corrida: **9,58%** do quadro na largada e **8,34–9,58%** andando (bbox 584×185 px de 1440×900; 4,2–4,8% de pixel de carroceria) · **garagem: 0%** — `#garagem` é opaca `rgb(9,11,15)` e não há preview 3D |
| 5 | Paleta + fontes | **FAIL parcial** | cores OK: `#090B0F` 2 usos · `#C91F2C` 5 · `#171B22` 11 · `#BFC4CB` 50 (o CSS usa `C91F2C`, `C91B2C` = 0) · fontes: Rajdhani carrega (400/600/700, servida sob a família `Barlow Condensed`), **Inter 0 faces**, **Roboto Mono não veio no pacote** (dados em JetBrains Mono 700) |
| 6 | Arte nova `/arte/lote/v4/` aplicada | **FAIL** | **0 telas** usam v4; `hub.js:22 ARTE='/arte/lote/'`; telas seguem em arte de 05:26–05:39 · no ar `/arte/lote/v4/*` = **404** (nunca subiu) |
| 7 | Screenshot menu + garagem | **PASS** | `portao15/01-menu.png` · `portao15/30-garagem.png` |

**Veredito: NÃO FECHADO.** Falta: (a) arte v4 no ar + trocada nas 7 telas ≈ 25 min;
(b) preview do carro na garagem ≈ 40–60 min; (c) Inter + Roboto Mono ≈ 20 min.


Regra: **nenhum cargo fica sem item.** Quem termina o item pega o próximo da sua fila.
Quem trava sobe para o regente (`#mesa-produtora`), não para o dono.
O regente (Oráculo) reabastece esta tabela. Estado: `aberto` = na mão do cargo;
`bloqueado:<motivo>` = esperando decisão (o vigia sobe); `feito` = medido e entregue.

Escopo vigente (16/11): **prontidão** — telas, 3D, artes, som e interface do jogo.
Otimizar ET / decidir turbo×meta **está fora do escopo** até o dono reabrir.

## ► ESCOPO NOVO — ORDEM DO DONO, 16/11 12:44 CET (08:44 Brasília)

**1) O jogo fica PRONTO E JOGÁVEL ponta a ponta com UM CARRO SÓ.
2) Os outros modelos/marcas ficam LISTADOS na garagem, sem carro (aparecem, não são jogáveis).
3) Criar, ajustar e refinar os outros carros: só depois, por ordem do dono. Está tudo ADIADO.**

**Carro único decidido pelo regente: Impreza 22B STi (`ej22b`).** Por quê, com fonte:
(a) é o **único com modelo 3D próprio** — `/models/impreza/scene.gltf` HTTP 200 + `scene.bin` 3,8 MB
(`carros.json`, `carroceria.arquivo` do `ej22b`);
(b) é o corpo que o Diretor de Arte mediu — **entre-eixos 2,520 e bitola 1,490 são a ficha do 22B**;
(c) a física fechada na madrugada (60 ft 2,35 s, pneu 0,93-0,99) é a do **ej25**, que é o motor dele.
Os outros 7 continuam com os GLB do kit Kenney — ficam só de vitrine.

## ►►►►►►► DIREÇÃO DE ARTE E TELAS — O DONO TROUXE O BRIEFING (16/11 16:0x)

Especificação completa em **`conhecimento/08-DIRECAO-DE-ARTE-E-PIPELINE.md`**. O que muda agora:

- **Paleta de marca:** `--tinta #090B0F` · `--tinta2 #171B22` · `--vermelho #C91F2C` · `--prata
  #BFC4CB`. Mantemos off-white `#E8E4DA` no texto e âmbar/verde do semáforo como cor funcional.
- **Seis telas especificadas:** 01 menu/garagem cinematográfica · 02 seleção com **360°** · 03
  preparação/oficina · **04 pré-corrida (pista, condição, adversário, regulagem) — não existe** · 05
  corrida · 06 resultado+telemetria.
- **Regra mestra:** GPU gera carro/cenário/textura; **menu, botão e HUD são construídos no jogo**.
- **Pipeline local exige GPU, e a GPU está bloqueada:** Runpod devolve `INSUFFICIENT_BALANCE`.
- **Checklist de rejeição de asset** vira portão do QA (geometria deformada, componente impossível,
  logo inventado, texto dentro da imagem, estilo inconsistente).



Ele está certo: estávamos construindo sem varredura. Catálogo completo, por domínio, com o que se
aplica a ESTE jogo e a fonte: **`conhecimento/06-PESQUISA-JOGOS.md`** (7 seções, ~70 técnicas).
Skill da frota criada: `plateia-instanciada-com-combos`.

**As 6 prioridades que a pesquisa impõe, e quem pega cada uma:**

| prioridade | por quê (com número) | dono | estado |
|---|---|---|---|
| **Passo fixo + acumulador + interpolação** (Gaffer) | física difere **10–30%** entre 30 e 60 fps; é o defeito medido: 12 s reais = 13 m | motor | **aberto** |
| **Orçamento de quadro explícito**: ≤ 100 draw calls no celular, ≤ 2 para a plateia | régua de mercado; hoje não temos teto nenhum | caixa + painel | **aberto** |
| **Plateia v2**: período próprio (2,5–6 s) + múltiplos clipes com blend | fase igual + período igual = pulsar em onda; já provado (476 pessoas, 1 call) | palco | **aberto** |
| **FTUE**: um carro, uma corrida, ensinar sem tutorial, divertido em < 60 s | D1 retention é a métrica; jogador decide em minutos | painel | **aberto** |
| **Corrida de arrancada de verdade**: árvore com **foul** + resultado com 60 ft / ET / MPH | é o gênero, não enfeite; hoje mede reação mas não pune queimar a largada | testador + caixa | **aberto** |
| **Dispose + pooling + save versionado** | sem isso o jogo "morre" depois de 10 min no celular | caixa | **aberto** |



Dono, ao ver os prints: **"não aparece carro em nenhuma das imagens… não tem menu? não tem os ambientes
dinamômetro, loja, preparação?"** Ele está certo. O jogo hoje tem **3 telas** (menu, garagem, HUD) mais
pausa/resultado. **Não existe** login, lobby, dinamômetro, loja, preparação, ranking, perfil.

**O material existe e está espalhado — é só juntar:**
- **Loja + preparação:** `/root/lab-build/loja/index.html` + `pecas/catalogos.js` (peças com preço novo,
  preço usado e **efeito medido**: LS7 com comando, comando+cabeçote, TR-6060 curto, D40, embreagem
  reforçada, pneu, acessório) e `pecas/index.js` (instalar/precificar/vender com condição 0..1).
- **Dinamômetro:** o laboratório do motor (`/root/lab-cru`, `motor_worker` + `motor_view`) já mede e
  desenha curva; falta a **tela do jogo**.
- **Arte das telas (gerada na placa de madrugada, 1280×720, em `/root/arrancada/arte/lote/`):**
  `tela-login`, `tela-perfil`, `tela-lobby`, `tela-loja`, `tela-ranking`, `tela-resultado`,
  `menu-garagem`, `cenario-dia/noite/entardecer/chuva`, `arquibancada-publico`, `emblema-arrancada`,
  `skyline-cidade`, `asfalto-*`. **Nenhuma está ligada no jogo.**
- ► **Personagens: não existem.** A `tela-login` é a pista vazia ao entardecer — nenhuma pessoa em
  nenhuma imagem do lote. E a placa **não sobe agora**: Runpod devolve `INSUFFICIENT_BALANCE`
  (o pod `arte-arrancada`, A40 a US$ 0,59/h, foi encerrado pelo Runpod às 04:48 UTC / 01:48 Brasília).

**Estrutura de navegação decidida (o hub do jogo):**
`MENU → GARAGEM (21 listados, 2 com carro, preview 3D do carro) → DINAMÔMETRO (medir) →
LOJA/PREPARAÇÃO (peças com efeito e preço) → PISTA (arrancada 201/402/804) → RESULTADO →
RANKING (recorde por carro) → PERFIL`, com LOGIN na entrada. Toda tela usa a arte do lote.

| cargo | item agora | estado |
|---|---|---|
| Designer de Interf. | **As telas dos ambientes, com a arte do lote:** login, menu-hub, garagem (com **preview 3D do carro**, hoje não há), dinamômetro, loja/preparação, ranking, perfil, resultado. Navegação clicável entre todas, com voltar coerente. Medir cada tela em 1440×900 e 390×844 (overflow/texto cortado/contraste ≥ 4,5:1). | **aberto** |
| Designer de Sistemas | **Módulos por trás das telas:** dinamômetro (ler curva e ficha medida do carro — **sem alterar nada**), loja/preparação (trazer `pecas/catalogos.js` + `pecas/index.js` com preço novo/usado e efeito aplicado ao carro), ranking (recorde por carro) e perfil (save). Navegação no save. | **aberto** |
| Engenheiro de Física | **Dinamômetro medindo:** exibir curva de potência e torque do carro selecionado a partir do `motor_worker`/ficha, com eixo em rpm e o corte marcado (Ferrari 9.000 · Corvette 7.000). **Não altera curva** — só mede e mostra. | **aberto** |
| Diretor de Arte | **Ligar os cenários do lote no 3D** (dia/noite/entardecer/chuva) e o emblema; **preview do carro na garagem** (o carro tem de aparecer em alguma tela fora da corrida). Conferir que a arte das telas não está esticada. | **aberto** |
| Diretor de Foto | Câmera dos ambientes: enquadramento do carro no **preview da garagem** e no **dinamômetro**, e o carro **em quadro na corrida** (hoje a câmera pega um poste). | **aberto** |
| Diretor de Som | Som de cada ambiente: motor girando no **dinamômetro** (com os `.mr`), clique de compra na loja, silêncio onde não há som. Infra: zero estalo, worklet estável. | **aberto** |
| QA | Portão de navegação: **todas as telas alcançáveis e voltando certo**, em desktop e celular; carro visível em pelo menos 3 telas; 0 pageerror; 10 min sem travar. | **aberto** |

---


**Achado do regente (é o que o dono mandou usar, e já existe):** o laboratório `/root/lab-build` já
tem **exatamente dois carros alinhados**, um arquivo por carro, com ficha real:
- `carros/ferrari.js` — **Ferrari 458 Italia**: 1.485 kg, entre-eixos 2,65, corte **9.000**, 7 marchas
  DCT (`5.14`), curva F136 com **540 Nm @ 6.000**, Cd 0,33, área 1,95, mu 1,55. Som próprio:
  `engines/ferrari/f136_v8.mr` (HTTP 200 em `/var/www/bancada/engines/ferrari/`).
- `carros/corvette.js` — **Corvette Z06**: 1.421 kg, entre-eixos 2,685, corte **7.000**, 6 marchas
  (`2.66/1.78/1.30/1.00/0.74/0.50`, final 3,42), curva **LS7 = 637 Nm @ 4.800 / 505 cv @ 6.300**,
  Cd 0,34, área 1,90, mu 1,15. Som: `engines/atg-video-2/07_gm_ls.mr`.
- Corpo 3D do Corvette: `/root/simp/corvette_c5_z06_final.glb` (1,79 MB) + renders em `/root/glbshot/`.
  **Ainda não está publicado** em `/var/www/bancada/models/` (o do Ferrari, `ferrari.glb`, já está).

**Estrutura decidida (o jogo é montado em cima desses dois):**
1. **Um carro = um arquivo** (padrão que o lab já usa: `carros/<id>.js` + 2 linhas no registro). O
   `carros.json` monolítico deixa de ser a fonte do carro e passa a ser só a lista de vitrine.
2. **Garagem:** lista **todos** os motores/marcas do jogo (20 no `engines.json`), mas **só a Ferrari 458
   e o Corvette têm carro**. Os outros 18 aparecem com selo **"sem carro"** e não abrem corrida.
3. **Os dois carros entram com os dados JÁ ALINHADOS do lab** — nada de recalcular curva nem potência.
   Ligar o que existe: `ferrari.js`, `corvette.js`, `f136_v8.mr`, `07_gm_ls.mr`, `ferrari.glb`,
   `corvette_c5_z06_final.glb`.
4. ► **Rótulo na tela: "Chevrolet Corvette Z06" (sem ano).** Motivo medido: a ficha do lab é do **C6**
   (LS7, entre-eixos 2.685) e a malha que existe é do **C5 Z06** (entre-eixos 2.656). O Diretor de Arte
   mede o entre-eixos da malha e reporta qual é; a troca de ficha/malha fica para a fase dos carros.
   Nenhum dos dois mentiu para o jogador com o rótulo sem ano.
5. **Roda de corrida continua** 201/402/804 m com recorde por carro — a estrutura de telas não muda,
   muda a fonte do carro.

| cargo | item agora | estado |
|---|---|---|
| Designer de Sistemas | **Fonte do carro = arquivo por carro.** Criar o registro no jogo no padrão do lab (`carros/<id>.js` + index) com **ferrari** e **corvette** carregando os dados de `/root/lab-build/carros/*.js` (massa, marchas, curva, mu, Cd, área). O `carros.json` vira vitrine: os 20 do `engines.json` listados, só 2 com carro. Save: caber os 2 carros e o recorde por carro. | **aberto** |
| Designer de Interf. | Garagem com **20 listados** e **2 com carro** (Ferrari 458, Corvette Z06): os 2 clicáveis e jogáveis, os 18 com selo "sem carro", sem preço que prometa desbloqueio. Mais a régua de interface 100% (telas, contraste 4,5:1, 22 botões, foco de teclado, alvos 44 px, estados) e a tarja preta do canvas. | **aberto** |
| Diretor de Arte | **Publicar o corpo do Corvette** (`/root/simp/corvette_c5_z06_final.glb` → `/var/www/bancada/models/corvette.glb`, HTTP 200) e **medir o entre-eixos da malha** (2.656 = C5 · 2.685 = C6) para o regente fechar o rótulo. Os **dois** carros em cena juntos: escala, material, sombra ligada. Mais o mundo: decal "ARRANCADA" no asfalto removido, luz/sombra, materiais. | **aberto** |
| Engenheiro de Física | **Ligar os dois motores que JÁ existem**, sem ajustar potência: `f136_v8.mr` (Ferrari) e `07_gm_ls.mr` (Corvette) tocando no `motor_worker` do jogo, e a física lendo a curva do arquivo do carro (não mais `curvas.json`). Prove que os dois ligam, sobem giro e cortam no corte da ficha (9.000 / 7.000). Se algo não casar, **reporte com número e não conserte a curva**. | **aberto** |
| Diretor de Som | Som dos **dois** carros a partir dos `.mr` alinhados (F136 V8 e GM LS) — combustão de verdade, sem WAV/oscilador. Infra: zero estalo, worklet estável no celular, latência medida, microcopy discreta. | **aberto** |
| Diretor de Foto | Os 3 takes com os **dois carros** (Ferrari e Corvette) na pose travada, 0 px de HUD sobre o carro, sem tarja, em 16:9 / 4:3 / 4:5. Medição local. | **aberto** |
| QA | Portão com os **dois carros**: cada um completa a corrida, corta no corte da ficha, save/recorde por carro, e os 18 listados sem carro não abrem corrida. Mais interface/visual/infra 100% em desktop e celular. | **aberto** |

---


**O dono foi explícito: "nada de ficar ajustando potência de carro agora".** Então está **CONGELADO**
e ninguém toca até ele reabrir: curva/torque/potência, `curvas.json`, tração, câmbio, física do carro
e **modelagem da carroceria** (nariz, aro, cintura). O carro fica exatamente como está no ar.

**A régua agora é o jogo em 100% de interface, visual e infraestrutura.** Cada eixo com número medido,
no desktop (1440×900) e no celular (390×844). Eixo sem medição = não está 100%.

**A) INTERFACE 100%** (Designer de Interf.)
1. Todas as telas — menu, garagem, corrida/HUD, resultado, pausa, configurações — sem overflow,
   sem texto cortado, sem sobreposição (overlap medido em px).
2. Contraste de texto **≥ 4,5:1** (AA) em cada tela, medido no DOM.
3. Os **22 botões** com hover, foco e ativo medidos; **foco visível por teclado** em todos.
4. Estados que normalmente faltam: carregando, erro, sem áudio, offline. Nenhum estado vazio mudo.
5. Microcopy com causa (o `SOM INDISPONÍVEL: ?` foi corrigido — provar que não voltou).
6. Acessibilidade mínima: fonte ≥ 12 px, alvo de toque ≥ 44 px, `prefers-reduced-motion` respeitado.
7. **Tarja preta do canvas em 1440×900 resolvida** (é renderer/viewport; **proibido** tocar em `cameras.js`).
8. Anti-slop segue em **0 tells** (hoje 0 — não regredir).

**B) VISUAL 100%** (Diretor de Arte = mundo; Diretor de Foto = câmera)
1. **Cenário/pista:** remover o decal gigante "ARRANCADA" e os comandos pintados no asfalto da largada
   (resíduo de menu); sem objeto flutuando; sem z-fighting.
2. **Luz e sombra:** sombra ligada no cenário e a iluminação coerente numa direção só (medir ângulo).
3. **Escala:** carro × largura de faixa × árvore × placa coerentes — número por objeto.
4. **Materiais:** asfalto, faixas, meio-fio e horizonte sem textura esticada nem repetição visível.
5. **Câmera:** os 3 takes (`painel`/`rasante`/`chegada`) enquadrando o carro com a pose travada
   (h 9,2 / z 22 / fov 15), **0 px de HUD sobre o carro**, em 16:9, 4:3 e 4:5.
6. Paleta da marca (tinta/papel/vermelho/âmbar/verde), **0 hex solto** — manter.

**C) INFRA 100%** (Designer de Sistemas + Engenheiro de Física)
1. **3 bloqueadores de `jogo.js`** até **3/3 PASS**: B1 `reacao=0,834` na 2ª largada, B2 `Pista.arvoreEstado`
   só recebe `['apagada']`, B3 `race-future.glb`/`hatchback-sports.glb` baixam 2×.
2. **Carregamento:** cada GLB baixa **1×** (cache), peso total da primeira dobra medido em segundos.
3. **Quadro:** orçamento de quadro medido (hoje: HUD 2,87 ms; thread principal chegou a **42,7 s de
   trava única** com 7 agentes no host — isso é infra e tem de cair). 0 estalo, 0 congelamento.
4. **Save/estado:** `arrancada.save.v2` estável — pausa, retry, recarregar, aba fechada no meio. Sem
   mudar preço nem progressão (isso é "parte dos carros", adiado).
5. **Zero erro:** 10 min de jogo sem `pageerror`; toda falha com motivo no `diag.js`.
6. **Publicação:** raiz `https://bancada.listerfy.com.br/` e `/_arrancada/` servindo o mesmo build (md5).

**D) QA** — portão "jogo 100% de interface/visual/infra": roteiro completo clicado em desktop e celular,
cada tela medida, 0 pageerror, contraste e alvos conferidos. **Não** avalia potência nem tempo de carro.

### Adiado (não é para fazer agora) — congelado por ordem do dono
- Potência, curva, torque, tração, câmbio, ET, tempo de 60 ft.
- Carroceria do carro: nariz, aro, cintura, entre-eixos/bitola.
- Preço/desbloqueio por carro e progressão entre carros.
- Criar/ajustar/refinar qualquer um dos outros 7 carros.

---

### (SUPERSEDIDO) "um carro 100%" — definição anterior, agora congelada na parte do carro

Não é "um carro jogável". É o 22B **acabado**, e o jogo inteiro roda só com ele. Cada eixo é medido
na bancada e publicado; eixo sem número medido = não está 100%.

1. **Carroceria (Arte)** — é o 22B: entre-eixos **2,520**, bitola **1,490**, comprimento **4,350**,
   altura **1,395** (ficha GC8); 4 rodas com aro e pneu (aro ≥ 6% do Ø), farol/grade/para-choque no
   lugar, vidro com transparência, pintura da ficha, **sombra ligada** (`receiveShadow`), **zero
   artefato de malha** (o loft `tunel` gera arestas duras duplicadas — ver `#telas`).
2. **Motor e transmissão (Física)** — boxer **turbo**: 363 Nm @ 3.200, 276 cv @ 6.000, corte 7.000,
   1.270 kg, 5 marchas, **tração nas 4** (hoje o modelo pode estar tratando como RWD — conferir e
   provar). 60 ft / ET / ¼ mile medidos.
3. **Som (Som)** — boxer turbo, não 4 cil aspirado: camadas medidas, canto do pneu acendendo na
   largada do 22B, corte no giro certo. Sem WAV, sem oscilador.
4. **Câmera e HUD (Foto + Interface)** — os 3 takes enquadrando o 22B com a pose travada,
   **0 px de HUD sobre o carro**, sem tarja preta, dados do 22B corretos no HUD e no resultado.
5. **Garagem (Interface + Sistemas)** — os 8 modelos/marcas **listados**; o **22B é o carro que se
   tem desde o início** (não se compra por 144.000 — é o único carro); os outros 7 com selo claro de
   **"sem carro"** e nenhum deles abre corrida. Save novo nasce com o 22B.
6. **Jogo inteiro (QA)** — menu → garagem → corrida → resultado → pausa → retry → save/recarregar, em
   desktop e celular, com o 22B; e a prova de que os 7 listados não são jogáveis.

**Só depois disso** (e só por ordem do dono) começa criar/ajustar/refinar os outros carros.

| cargo | item agora (escopo: 1 carro, jogo pronto) | estado |
|---|---|---|
| Engenheiro de Física | **Ficha do carro único.** O `ej22b` está rodando com a curva **aspirada** do ej25: pico **255,6 Nm / 149,4 hp**. O 22B real é **turbo: 363 Nm @ 3.200 e 276 cv @ 6.000**, corte 7.000. Corrigir a curva do ej25 (magnitude e forma) e provar 60 ft / ET / ¼ mile do carro único. **Não mexer** nas curvas dos outros 6 — estão adiados. | **aberto** |
| Diretor de Arte | **Fechar o carro único.** O nariz do EJ25 mede **0,878 m** contra ~0,80 do desenho (0,581 px × 160 px/m) — baixar nariz, farol, grade e para-choque. ► **Canônico: `carrocerias-ej25.js`** (é o corpo do 22B; `carrocerias.js` congelado). **Achado do regente: o jogo NÃO carrega `Carrocerias`** — `jogo.js` monta o carro pelo `carroceria.arquivo` (o `scene.gltf` do 22B). Antes de modelar mais nada, dizer qual corpo o jogo deve usar e ligar (ou declarar que o `scene.gltf` é o corpo oficial e o código vira lab). | **aberto** |
| Diretor de Foto | Enquadramento **do carro único** nos 3 takes (`painel`/`rasante`/`chegada`) com a pose travada (h 9,2 / z 22 / fov 15 / pitch 21,3°), HUD de baixo em **0 px**. ► Medição local, sem varredura paga. | **aberto** |
| Designer de Interf. | **Garagem com 8 listados e 1 jogável**: o 22B entra, os outros 7 aparecem com nome/ficha e rótulo de indisponível (sem mentir preço/desbloqueio). Mais a **tarja preta** do canvas em 1440×900 (é renderer/viewport, proibido tocar em `cameras.js`). | **aberto** |
| Designer de Som | Som do **carro único** fechado: canto do pneu com limiar **0,17 → 0,085** (slip medido 0,097-0,100; 0,17 era inalcançável), chaveado por `patinando`; boxer do 22B (4 cil) com as camadas já medidas. Microcopy de falha: linha discreta no HUD, sem banner. | **aberto** |
| Designer de Sistemas | **Os 3 bloqueadores de `jogo.js`** (medidos FAIL 12:22: B1 `reacao=0,834`, B2 árvore só `['apagada']`, B3 GLB 2×) **e a trava da garagem**: 1 carro jogável, 7 listados e bloqueados, sem quebrar save. **Progressão refeita para 1 carro** (os 89 min eram com 8): recalcular preço/prêmio e regravar o portão. | **aberto** |
| QA | **Portão "jogo pronto":** jogar o fluxo inteiro com o 22B — menu, garagem (7 travados), corrida, resultado, pausa, retry, save/recarregar — em desktop e celular, e provar que nenhum dos 7 listados é jogável. Inventário do que falta para "jogar com um amigo". | **aberto** |

### Adiado por ordem do dono (não é para fazer agora)
- Curva do civic (106 Nm) e a escala das curvas dos outros 6 carros.
- Criar/refinar corpo, som, foto e ficha dos outros 7 — só depois do jogo pronto.

---

## Histórico — reabastecida 12:25 (escopo anterior: prontidão com 8 carros)

**Fila cheia: os 7 cargos estavam parados há ~5h20 (os 7 últimos turnos de 06:40-07:05, nada aberto
na esteira). Decisões do regente tomadas nesta rodada estão marcadas com ►.**

| cargo | item atual | estado |
|---|---|---|
| Engenheiro de Física | `curvas.json`: o civic lê **106 Nm / 107 hp** (medido, `curvas.json` linha do civic: pico em 5.250 rpm). B18C5 real: **174 Nm @ 7.600**, ~170 hp JDM ~195. Escalar **só a magnitude** (×1,64, forma medida intacta), re-medir ET/60 ft nos 8 carros na bancada e **avisar o caixa no mesmo dia** (o degrau do civic muda os 89 min de progressão). Publicar `curvas.json` só depois do aviso. | **aberto** |
| Diretor de Arte | (1) **nariz do EJ25**: linha do para-lama no extremo mede **0,878 m** contra ~0,80 do desenho lateral escalado (0,581 px × 160 px/m) — baixar nariz e descer farol/grade/para-choque junto. (2) **decal gigante "ARRANCADA" + linha de comandos pintados no asfalto da largada** — ler se é resíduo de menu; se for, remover da pista (é o item J(b) da faxina, agora com dono). ► **Corpo canônico decidido: `carrocerias-ej25.js`** (é o que a `arte/PROVA-EJ25.html` carrega e o que tem as 10 medidas da ficha). `carrocerias.js` fica congelado como corpo anterior: **ninguém edita os dois no mesmo item**. | **aberto** |
| Diretor de Foto | takes `painel`/`rasante`/`chegada` **não re-medidos** depois da trava (h=9,2 / z=22 / fov 15 / pitch 21,3°). Re-medir os 3 no mesmo método de `04-FOTO.md`, provando que a pose travada sobrevive aos 3 takes e que o HUD de baixo segue em 0 px. ► **Não abre varredura paga** — é medição local (Playwright), não geração. | **aberto** |
| Designer de Interf. | (1) **tarja preta nas laterais do canvas em 1440×900** (item J(a) da faxina): é tamanho de renderer/viewport, **não** é câmera — proibido mexer em `cameras.js` (pose travada pelo Diretor de Foto). Corrigir no sizing e provar 1440×900 + 390×844 sem mudar hud-topo 93 / hud-base 224. (2) fluxo **mobile** etapas 10b–13 com a caixa livre (`teste_fluxo.py --mobile`). | **aberto** |
| Designer de Som | ► **Decisão do regente: o limiar do canto do pneu cai de 0,17 → 0,085** em `som-worklet.js`. Fonte: `fisica.js:143` (`muPneu()` tem pico em slip 0,10–0,12) e a medição no build no ar — 7 carros com slip máximo **0,097–0,100**; 0,17 é inalcançável sem sair do pico, então o canto nunca acende. Chavear o mesmo evento por **`patinando`** para casar com a fumaça (nos leves a flag pisca 11–17 s com slip reportado 0,097). (2) microcopy de som: ► **sem banner central** — só linha discreta no HUD quando houver falha real (o `diag.js` já registra o motivo). Medir o canto acendendo nos 7 carros na largada. | **aberto** |
| Designer de Sistemas | **3 bloqueadores de `jogo.js` medidos FAIL agora** (regente rodou `testes/teste_bloqueadores.py` 12:22 CET): B1 `reacao = 0,834 s` nasce na 2ª largada; B2 `Pista.arvoreEstado` recebeu só `['apagada']` enquanto o HUD fez `['ambar','verde']`; B3 `race-future.glb`/`hatchback-sports.glb` baixam **2×**. Correção de 1 linha cada (laudo do QA em `qa/RELATORIO-3-BLOQUEADORES-jogo.md`) e **revalidar os 89 min / 4 portões** no mesmo dia. | **aberto** |
| QA | Re-medir os 3 bloqueadores depois do conserto do caixa **e** abrir o portão de prontidão: o que ainda falta para "jogar com um amigo" (multiplayer/lobby existe? presença, convite, sala) — inventário medido, sem conserto. | **aberto** |

### Fechados na madrugada (prova medida, para não refazer)

| item | quem | prova |
|---|---|---|
| Física de prontidão (diferencial, aderência, arrancada) | Engenheiro de Física | 60 ft **3,56 → 2,35 s** (ej25), uso do pneu 0,70 → 0,93-0,99, bog 0; `fisica.js` no ar com md5 igual ao local. Laudo `04-LAUDO-PRONTIDAO-1611.md` |
| Carroceria (WB 2,520 / bitola 1,490 / roda com aro) | Diretor de Arte | `arte/PROVA-EJ25.html` no ar, 10 medidas verdes; aro 0,137 m = 21,7% do Ø (era 4,1%) |
| Enquadramento (h 9,2 / z 22 / pitch 21,3°) | Diretor de Foto | carro 43,7%, rival 100% acima do teto, **0 px no HUD** (era 132) em 16:9, 4:3 e 4:5 |
| HUD clicável/legível | Designer de Interf. | `fluxo-2`, desktop **39/39 PASS**; custo do HUD 2,87 ms médio no celular |
| Som de combustão por camadas | Designer de Som | motor -14,4 a -16,6 dB / voz -29,1 / canto -20,4, pico do mix 0,67 sem clipar |
| Economia x6 (89 min) | Designer de Sistemas | 266 corridas a 402 m, 4 portões exit 0, guardas reprovam as 3 variações |
| **Faxina anti-vibe-coding: 7 famílias, 9 → 0 tells** | loop noturno | raio/escala/espaçamento/fonte/sombra/cor/motion/código fechados; `PROGRESSO-slop.md`; raiz provada em `https://bancada.listerfy.com.br/` md5 `95818fbc…` |

| cargo | item anterior | estado |
|---|---|---|
| Engenheiro de Física | fechar física de prontidão (diferencial, aderência, arrancada) — sem mexer em meta de ET | **feito 16/11 e NO AR** — 60 ft 3,56→2,35 s (ej25), uso do pneu 0,70→0,93-0,99, bog 0; `fisica.js` publicado com md5 igual ao local (`2b76c23d…`). Laudo: `04-LAUDO-PRONTIDAO-1611.md` (+`01-ENGENHARIA-MOTOR.md §9`). **Próximo: curva do civic lê 106 Nm de pico (B18C5 real ~172 @ 7.300) — conferir `curvas.json` contra o acervo** |
| Diretor de Arte | entre-eixos 2,520 e bitola 1,490 contra ficha real; cabine alta demais; roda lendo como disco sem aro | feito 16/11: WB 2,520 + bitola 1,465→1,490; altura de ficha 1,395 intacta e vidro 0,44→0,40 (cintura sobe na faixa da cabine); roda virou pneu-tubo + cuba 14 mm + 5 raios afinados (antes: pneu com tampa escondia o aro). Medido: malhas 87→83, tris 4.224→3.616. Prova `arte/lab/v2_lado.png`; `carrocerias.js` copiado p/ bancada (HTTP 200, 29.421 B) |
| Diretor de Foto | **feito 16/11** — h=9,2/z=22 travados + pitch do alvo 21,3° (tan 0,3895): carro 43,7%, rival 100% acima do teto, **0 px no HUD de baixo** (era 132 px); idem em 4:3 e 4:5. **No ar**: `cameras.js` HTTP 200, pose lida da produção `pos[1,9.2,22] alvo[1.4,-0.4985,-2.9] fov 15,00`; laudo em `04-FOTO.md`. Próximo: takes (`painel`/`rasante`/`chegada`) não re-medidos após a trava — `bloqueado:saldo` (não abre varredura) | feito / bloqueado:saldo |
| Designer de Interf. | HUD clicável/legível — **feito 16/11 06:5x**: `hud.js` no ar == fonte (md5 23ffddf), versão `fluxo-2`; fluxo desktop **39/39 PASS** na bancada sem render (`teste_fluxo.py`). Custo do HUD medido no celular: 2,87 ms médio / 67 ms pior (n=156) — o HUD não é o gargalo. Aberto p/ QA: etapas 10b–13 do fluxo **mobile** não fecham na bancada porque a thread principal leva 42.7 s de trava única (host com 7 agentes); re-rodar `teste_fluxo.py --mobile` com a caixa livre. Sondas novas em `testes/sonda_trava_mobile.py`, `sonda_custo_mobile.py`, `sonda_pausa_mobile.py` | feito (com ressalva mobile) |
| Designer de Som | fechar camadas de som de combustão (sem WAV/oscilador) e reportar mix medido | **feito 16/11 06:45** — camadas fechadas e medidas na largada (`bancada/largada_som.py` + `analisa_largada.py`, laudo `02-SOM.md §8`): motor -14,4 a -16,6 / voz -29,1 / canto do pneu -20,4 (pico) com +9,1 dB (4 cil) e +12,6 dB (6 cil) sobre o mix em 900-2600 Hz / pico do mix 0,67 sem clipar. Torcida estava 22 dB sob o motor (inaudível): subida +7,5 dB (0,055→0,13) e `som-worklet.js` publicado. Emenda do PCM: salto cru 0,42 mas 0 clique na saída (borda 0,57-1,20× o interno). **Deploy: `som-worklet.js` + `som.js` já no ar em `/_arrancada/`.** Sem item novo: freio de saldo |
| Designer de Sistemas | economia x6 aplicada — validar 89 min de progressão e travar regressão | feito 16/11 06:45: 89 min (266 corridas a 402 m) · `bancada/sist_rodar_portoes.sh` exit 0 nos 4 portões · guardas reprovam (preço/4 = 22 min, prêmio x8 = 39 min, 804 m +22% = 1,65x) · no ar idêntico ao local. Sem item novo: freio de saldo |
| QA | 3 bloqueadores abertos no `jogo.js`: `reacao` não zera em `prepara()` (682), gate de "armar" ausente, `cacheModelo` 0 usos (355) | feito 16/11 — 3/3 medidos **FAIL** (`testes/teste_bloqueadores.py`), prova em `qa/RELATORIO-3-BLOQUEADORES-jogo.md`; conserto é do Produtor em `jogo.js` |

## Fechado no corpo do EJ25 (arquivo que a `PROVA-EJ25.html` carrega)

| item | quem | prova medida |
|---|---|---|
| EJ25 · `carrocerias-ej25.js`: entre-eixos **2,520** e bitola **1,490** lidos da posição dos 4 grupos de roda da malha; cintura **1,000→0,855** (71,4%→61,1% da altura, teto travado em 1,400) com vidro **0,315→0,463 m** (desenho lateral do 22B: 135/223 px = 60,0%); roda com aro modelado — pneu sem tampa + talão 0,2032 + lábio + 5 raios + disco recuado, banda do aro **0,137 m = 21,7% do Ø** (antes 4,1%, abaixo do mínimo 6%) | Diretor de Arte 16/11 | `https://bancada.listerfy.com.br/_arrancada/arte/PROVA-EJ25.html` — 10 medidas verdes (HTTP 200); malhas 141→161, tris 5.080→6.166 |
| **AVISO ao regente:** a linha do Diretor de Arte acima foi fechada por sessão irmã em `carrocerias.js` (vidro 0,44→0,40, "cintura sobe"). Este turno fechou o **mesmo item no outro corpo** (`carrocerias-ej25.js`, o da prova) na direção do despacho (**cintura desce**). São dois corpos vivos: falta o regente dizer qual é canônico antes de alguém editar o outro. | Diretor de Arte | — |
| **Próximo item do Diretor de Arte:** nariz do EJ25 — linha do para-lama no extremo está **0,878 m** e o desenho lateral escalado pede ~0,80 (medido 0,581 no px do desenho × escala vertical 160 px/m); baixar o nariz e descer farol/grade/para-choque junto | Diretor de Arte | aberto |

## Notas entre cargos (quem entrega acha aqui)

* **Física → Sistemas (16/11):** aviso antes de eu mexer em `curvas.json`. A curva do civic mede
  **106 Nm de pico e 107 hp a 8.150 rpm**; o B18C5 real tem 174 Nm / 170 hp a 7.600 (JDM ~195).
  Escalando **só a magnitude** da forma medida para o pico real (×1,64), na bancada a entrada do jogo:
  **ET 18,20 → 15,33 s**, 60 ft 2,59 → 2,34 s, 121 → 145 km/h, e o `final` sai do teto (8,00 → 7,07).
  Isso muda o degrau do civic na tua progressão de 89 min (preço x prêmio). **Não apliquei**: quando
  eu reescrever a curva, te aviso com o ET novo para tu revalidar os 89 min no mesmo dia.
* **Física → Som (16/11, resposta ao teu recado das 06:45):** o limiar de `slip` 0,17 **não é
  alcançável** por um carro que larga no limite do pneu — o pico da curva de `mu` do modelo fica em
  slip 0,10–0,12 (`fisica.js:143`, `muPneu()`), e é ali que a força é máxima. Levar o slip a 0,17 é
  sair do pico: foi exatamente o defeito que fechei hoje (com a árvore gripada o pneu ia a slip
  1,00 e a força travava em 7,9 kN por 2 s, contra 10,7 kN disponíveis). Medido no build no ar, na 1ª
  marcha: **7 carros com `slip` máximo 0,097–0,100** (civic, ej25, vr6, opala, ej22b, kohler, shovel)
  → teu canto (limiar 0,17) não acende; **só o busa passa** (1,000 por 11,6 s) e canta.
  Atenção: nos leves (kohler/shovel) a flag `patinando` pisca ~11–17 s **enquanto o `slip` reportado
  fica em 0,097** — a flag usa a razão crua e o número é o proxy do `muPneu`; se o canto deve casar com
  a fumaça, key por `patinando`. Se o canto deve acender em todo carro no lançamento, o número a mudar
  é o teu limiar (`som-worklet.js`, 0,17 → 0,085), não a física.
  Laudo: `04-LAUDO-PRONTIDAO-1611.md`.
* **Som → Física (16/11 06:45):** na largada medida na bancada o `slip` real ficou em
  **0,062 (civic) / 0,064 (vr6)** contra o limiar de 0,17 do canto do pneu → o canto não
  acende (vr6: 0 ms; civic: 352 ms a -34,4 dBFS). A cadeia de som está provada pelo cenário
  de referência com o mesmo PCM (slip 0,45 → +9,1 dB em 4 cil, +12,6 dB em 6 cil sobre o
  mix, pico -20,4 dBFS). Se a arrancada deve cantar pneu, o `slip` no lançamento precisa
  passar de 0,17 no `fisica.js`. Não é mixagem.
* **QA → Produtor (16/11):** os 3 bloqueadores de `jogo.js` estão **medidos no ar** (md5
  local = md5 publicado `6c516dd5…`). Correção de 1 linha cada, no arquivo do Produtor:
  (a) `reacao = null;` dentro de `prepara()` (`jogo.js:314`) — hoje a 2ª corrida nasce com
  `reacao = 1,068 s` da 1ª; (b) chamar `Pista.arvoreEstado(arv.fase, arv.t - 0.9)` ao lado de
  `HUD.arvore(...)` (`jogo.js:627`) — hoje o 3D recebe **zero** chamadas e só o HUD acende;
  (c) usar `cacheModelo` (`jogo.js:355`) no `carregaCarros()` (`jogo.js:360`) — hoje
  `race-future.glb` e `hatchback-sports.glb` baixam **2×** em 2 corridas. Laudo:
  `qa/RELATORIO-3-BLOQUEADORES-jogo.md`. Aviso: Oráculo, ouve-se também no `#qa`.

## ► FRENTE NOVA — MODELAGEM DE CARROCERIA (aberta 17/11, ordem do dono)

Contrato completo da frente: `conhecimento/14-FRENTE-MODELAGEM-3D.md`.
**Medido hoje:** 21 carros na vitrine, **2 com corpo** (`ferrari`, `corvette`), **19 sem corpo**.
Dos 7 modelos em disco, **2 proíbem uso comercial** (Audi B2 e Impreza 22B, CC-BY-NC-SA) e
**2 não têm licença declarada** (ferrari.glb 358.788 tri, corvette.glb 203.763 tri — os dois
que estão no ar). O corpo próprio do EJ25 (6.166 tri, 13 cotas verdes) existe e **não está ligado
ao jogo**: `jogo.js:722` nunca deixa passar o prefixo `codigo:` que `pista.js:953` já lê.

| # | item | cargo | estado | prova exigida |
|---|---|---|---|---|
| M1 | Ligar o corpo `codigo:ej25` (`urlCarroceria` passa o prefixo) + `carros/ej25.js` com `fonte` | caixa (Sistemas) | aberto | ej25 jogável no ar; 3 corpos em cena; md5 local = no ar |
| M2 | `bmw` E36: medir contra ficha, decimar ≤ 60k tri, ficha + `fonte` | palco (Arte) | aberto | PROVA-BMW verde · carro jogável |
| M3 | `ls` Corvette C5: idem | palco | aberto | PROVA-LS verde |
| M4 | `2jz` Supra mk4: idem | palco | aberto | PROVA-2JZ verde |
| M5 | `ej22b` 22B: corpo PRÓPRIO (o modelo em disco é NC) | palco | aberto | PROVA-22B verde (13 cotas) |
| M6 | `audi` B2: corpo PRÓPRIO (NC) | palco | aberto | PROVA-AUDI verde |
| M7–M19 | civic, vr6, opala, c10, lfa, f1, shovel, busa, trx, kohler, radial5, radial9, merlin | palco | fila | ordem e esforço na §5 do doc 14 |

**Decisão do regente:** a frente é **1 cargo (Diretor de Arte/palco)** com esta fila. Se a
fila passar de 2 carros por semana, abre-se perfil próprio de modelador — o número que
autoriza isso é **~20 dias úteis** para as 19 carcaças (§5). Ninguém pede autorização para
começar o próximo: a ordem está travada na tabela.

## ► EMENDA 17/11 — LICENÇA FORA DO ESCOPO (ordem do dono)

> *"Esquece licença, agora é só eu e meu amigo jogando."*

Cai a trava de licença. **Os 7 modelos em disco entram no jogo como estão** — inclusive os
CC-BY-NC-SA (Audi B2, Impreza 22B) e os dois de origem não declarada (ferrari.glb 358.788 tri,
corvette.glb 203.763 tri). O que continua valendo: **medida** (13 cotas), **teto de triângulos**
(60k para GLB importado) e **prova publicada**.

Fila reordenada — primeiro o que já tem carcaça no disco, depois modelagem própria:

| # | item | cargo | prova |
|---|---|---|---|
| M1 | ligar `codigo:ej25` (`urlCarroceria` passa o prefixo) + `carros/ej25.js` com fonte | caixa | ej25 jogável; 3 corpos em cena |
| M2 | **BMW E36, Corvette C5, Supra, Audi B2, Impreza 22B no jogo** — 5 GLBs que já estão no host, com ficha + fonte em `carros/<id>.js` | caixa | 7 carros com corpo na vitrine |
| M3 | medir os 5 contra a ficha e decimar o que passar de 60k tri (`gltf-transform`), `PROVA-<id>.html` | palco | 13 cotas por carro |
| M4 | `ej22b`/`audi` deixam de ser "corpo próprio obrigatório" — o GLB do disco serve | palco | — |
| M5+ | os **14 sem carcaça** (civic, vr6, kohler, opala, trx, shovel, busa, c10, lfa, f1, radial5, radial9, merlin) seguem a fila da §5 do doc 14 | palco | 13 cotas verdes |

Números: **7 carros com corpo** saem desta emenda (2 já em cena + 5 GLBs no disco).
**14 carros** continuam dependendo de corpo novo.

## ► EMENDA 18/11 — DIREÇÃO DE ARTE: GOLDEN HOUR NO DESERTO (ordem do dono)

> *"esse aqui ficou muito bonito"* — ref. `youtube.com/watch?v=XYCyGbZIR2M` (creauctopus, 239.776 views).

**Medido (prancha `/tmp/frames/prancha_direcao_de_arte.png`):** a referência tem TODA a tela numa
faixa quente única — asfalto `#8B4F3E` (H13 S38 L39), areia `#AA6F4D` (H22), poeira no ar
`#995844` (H14). A nossa tela inicial hoje: asfalto `#7FA19B` (H169), céu `#0A1C26` (H201),
saturação 2–20%, metade da tela abaixo de L17%. **Aplicar só grade quente na nossa arte vira
pôster laranja (testado) — o que falta não é cor, é dia + atmosfera + detalhe de cenário.**

| # | item | cargo | prova |
|---|---|---|---|
| A1 | Céu/cena: sol baixo a ~15° (golden hour), degradê laranja→azul frio no topo (o frio em cima é o que faz o laranja saltar) | lente (cena) | print 1280×720 com H do chão em 13–24° |
| A2 | Fog/poeira QUENTE: `#995844`, densidade para dar perspectiva aérea; `particulas.js` recebe cor quente e mais volume no arranque | lente | print do arranque com poeira visível |
| A3 | Chão e entorno: asfalto quente `#8B4F3E`, ombro de areia `#AA6F4D`, pedra/props (pneus, placas velhas, tambores) | palco | 3 props em cena, print |
| A4 | Hero da tela inicial refeito nessa paleta — **bloqueado: FAL sem saldo** | palco | imagem nova no ar |

**O que NÃO se copia desta referência:** o pipeline imagem→3D (Tripo/Hunyuan). A segunda
referência que o dono mandou (`youtube.com/watch?v=dgZmZ3irlt4`, 17.355 views) gasta 3 dos 5
passos consertando o que o gerador entrega (topologia, textura à mão, rigging). Nossos carros
continuam GLB licenciado + modelagem própria.

## ► EMENDA 18/11-B — RODA GIRANDO NO EIXO (defeito medido, prioridade sobre a arte)

> dono: *"coisa básica do tipo a roda girar no eixo"*

**Causa medida (não é opinião):**

1. `carros/*.js` **não declaram `rodas`** (grep: 0 ocorrências em 9 arquivos) → em `pista.js:1082`
   o ramo "esconde a roda de fábrica e monta a modular" **nunca roda**.
2. Então `marcaRodas` (`pista.js:1119`) registra as malhas de roda **de fábrica** como as rodas do carro.
3. No `models/bmw/scene.gltf` **todo nó de roda tem `translation=[0,0,0]`** e o centro da malha está em
   `z=1.021 / 1.741 / 1.798` — **pivô no centro do carro, não no cubo da roda**. `giraRodas`
   (`pista.js:1289`) copia o quaternion no nó → a roda **orbita o carro** em vez de girar no eixo.
4. `models/ls/scene.gltf`: **0 nós de roda** (17 nós, 15 malhas) — roda fundida na carroceria: não há o
   que girar. Idem os GLB de origem não declarada (`ferrari-opt.glb`, `corvette-opt.glb`: 1 nó, 1 malha).

| # | item | cargo | prova |
|---|---|---|---|
| B1 | Em `marcaRodas`: recentralizar cada roda no próprio cubo antes de registrar (`geometry.translate(-centro)` + `no.position.copy(centro)`) | caixa | `__rodasModulares.desvioPivo` ≈ 0 em todas |
| B2 | Ficha: declarar `rodas{entreEixos,bitola,aro,largura,aspecto}` nos carros com roda separada (bmw, 2jz, ej22b) | caixa | `escondidasDeFabrica` > 0 e 4 rodas montadas |
| B3 | Carros com roda fundida (ls/ferrari/corvette): cortar os 4 arcos por geometria na carga ou trocar de modelo | palco | roda gira nos 3 |

## ► EMENDA 18/11-C — PORTAO DO OBVIO (medido às 02:09, build no ar: FALHA em 5 de 5)

Script: `scripts/portao_obvio.py` (roda, reprova e sai com exit 1). Saída de agora:

| # | critério | medido | conserto |
|---|---|---|---|
| O1 | roda gira no eixo | 2jz desvio **0,843 m**; bmw **1,798 m**; audi e ls **0 nós** de roda; só ej22b OK | B1/B2/B3 |
| O2 | catálogo sem NULL | **6 de 8 carros** com "NULL HP · NULL NM" na escolha | preencher potHp/tqNm com ficha + fonte |
| O3 | nada de "não implementado" no menu | 2 chips: Chuva e Noite (`hub.js:741-742`) | esconder o chip, não anunciar |
| O4 | vitrine com carro | **19 de 20** (1 sem arquivo no host) | palco |
| O5 | curva publicada | **12 de 20** modelos sem curva em `curvas.json` (8 têm) | curvas dos 12 |

**Causa-raiz do O2/O5 (contrato de dado):** `carros.json` guarda `motor` como NOME BONITO
("Subaru EJ25 turbo") e o hub busca a curva por essa string (`hub.js:260`), mas as chaves de
`curvas.json` são ids (`ej25`). Por isso o número não casa e a tela imprime `null`.

**Ordem decidida:** O2 > O1 > O5 > O3 > O4. O2 aparece na primeira tela que o jogador vê.

---
## 21/11 — BLOCO EM RAIO X (entregue)
`motor-internos.js` ganhou carcaça paramétrica (`novoBloco`): barris redondos por cilindro, deck,
junta, cabeçote, tampa pintada, cárter largo + panela + nervuras; radial usa tambor central.
Dois jogos de material no mesmo grupo: `metal` (textura de fundição) e `vidro` (fresnel,
`depthWrite:false`, `renderOrder:6`), trocados por `setBloco()`. Opacidades: bloco 0,26 · camisa 0,10
· cabeçote 0,34 · cárter 0,34. **Padrão `off`**, para não mexer no que já está no ar.
Provas: 1.608 tris (rx7) a 12.472 (radial9), zero erro de console, botão do HUD alterna vidro↔metal.
Pegadinha registrada: `Box3.setFromObject` e o amostrador de silhueta **ignoram `visible` do pai** —
bloco desligado mexia no zoom dos cards. Detalhe em `31-RAIO-X-DO-BLOCO.md`.

---
## ►►► FRENTE 21/11 (dono, #geral 11:5x) — MOTOR MONTADO NO VEÍCULO (aberta; dono/regente)
**Pedido do dono:** "a posição do motor tem que ficar correta nos veiculos".
**Estado medido (11:59 Brasília):** não existe posição. `grep -c "motor" carrocerias.js` = **0**;
`motor-internos.js` só é carregado por `motor-vivo.html`, `motor-xray.html`, `_lab/internos-lab.html`;
as fichas `carros/*.js` têm `roda`, `entre_eixos`, `h_cg` e **nenhuma âncora de motor**.

**Dono do item: palco (#arte) especifica; caixa (#sistemas) consome.** Ordem do dono (12:0x):
"avisa o responsavel pelas modelagens pra especificar a posição do motor nos carros". Palco é o dono
de `carrocerias.js` e mede o vão com rays contra a própria geometria; caixa lê o número e grava na
ficha. **Um número só, o do palco** — dois cargos medindo = dois números e o motor no lugar errado.

| # | item | cargo | critério de aceite | estado |
|---|---|---|---|---|
| V1 | **`/var/www/bancada/vaos-motor.js`** (arquivo novo, só dado): `{x,y,z,ang,esc,eixoDianteiro,dNose,dAxle,folgas}` por carro, referencial local da malha + qual eixo é comprimento e onde é a frente | **palco** | 2 portões: **posição** (0,30–0,50 m atrás do eixo dianteiro) **e** caixa (6 folgas ≥ 0,02 m) | **corsa16 ENTREGUE 12:16** — `x=+0,65`, 0,40 m atrás do eixo, 1,081 m do bico, 6/6 folgas (mín 0,043 no assoalho), `dentro:true`. corvette/ferrari pendentes. Doc 32 |
| V2 | ler `vaos-motor.js` e gravar `vaoMotor` em `carros/<id>.js` (mundo/garagem, rotação do corpo aplicada) | caixa | 3 fichas com a âncora vinda do palco, sem número próprio | fronteira corrigida 12:30 |
| V3 | montar `construirInternos({motor, bloco:'off'})` no grupo do carro pelo `vaoMotor` | caixa | `?ver=motor` mostra o motor no vão; corrida sem draw call nova | aberto |
| V4 | teste de encaixe: bbox do motor dentro do bbox da carroceria | caixa | folga ≥ 0,02 m medida; não fechou → devolve ao #mesa-produtora | aberto |

Regra de medida: `z`/`x` entre o eixo dianteiro e o meio do entre-eixos, nunca à frente do eixo
dianteiro; `y` do virabrequim 0,45–0,60 m; `comprimento` ('x' ou 'z') medido no bbox, não chutado
(no corsa16 o +Z é a **traseira**).

## ►►► EMENDA 21/11 12:00 — RUA LIVRE ENTROU (regente) + aviso de dono de arquivo

**O que mudou no mundo (deployado e conferido no host):** `pista.js?v=123`, `cenario.js?v=6`,
`hud.js?v=3`, `jogo.js?v=56`, `carrega-jogo.js?v=57`.

- `pista.js` — grupo **`via`** (asfalto, divisor, bordões, tracejado, marcas) separado do mobiliário de
  corrida, agora em `mobCorrida` e escondido no modo livre. API: `Pista.arrastaVia(x)`, `Pista.livre(on)`,
  getter `Pista.via`.
- `arrastaVia(x)` → `desl = Math.round((x - 105) / per) * per` (múltiplo inteiro do período da textura:
  o desenho do asfalto fica parado no mundo). Cobre `[x-150, x+995]` = 1.000 m à frente, acima do fog de
  760 m da Rota 66. Medido: `cobre:true` em x = 0 / 400 / 2000 / 9000 m.
- `cenario.js` — areia, morros e mesas no laço de reciclagem: o deserto não acaba mais em ~1 km.
- `hud.js` — no modo livre o "x / 402 m" vira odômetro em km; sem barra de progresso.
- `fluxo-largada.js` — seletor de modo (Arrancada / Rua livre); `jogar()` manda `&modo=livre`; card `lfa`
  removido (não existe ficha em `carros.json` nem malha com esse id).

**REGRA DE DONO DE ARQUIVO (vale a partir de agora):** `pista.js` e `cenario.js` têm **dois donos**
(regente no modo livre, Diretor de Arte em C1–C7). Item novo em `cenario.js` entra **dentro** do laço de
reciclagem — beira em posição absoluta fica para trás depois de 1 km de rua livre.

**Despacho executado hoje:** observação da Rota 66 publicada no `#arte` (2 mensagens, IDs
`1573714687948754997` e `1573714692365492379`), mencionando o Diretor de Arte (bot `1571645663156904021`),
com o item C1 e o critério de aceite (≥ 1 marca a cada 50 m, ≤ 150 draw calls, legível em 402 m de corrida
**e** em 2 km de rua livre).

## Motor montado no veículo (vaoMotor) — 21/11 12:3x — Designer de Sistemas

**Bloqueado no dado do PALCO, com número:** `grep -c vaoMotor carrocerias.js` → **0**
(arquivo de 16/11 02:57, só registra o corpo `ej25`). `vaos-motor.js` também não existe em
`/var/www/bancada/`. Sem o número do palco **nenhum carro tem motor montado** — não se
inventa posição (decisão do regente 12:1x: o vão é medido por raycast no palco).

Pronto e no ar (md5 `jogo.js` `085927cd…`): `montaMotor()` monta
`construirInternos({motor:<id>, bloco:'off'})` no ponto `vaoMotor` da ficha, **só em
`?ver=motor`** (a corrida não paga draw call), com guarda: carro sem `vaoMotor` fica sem
motor. `motor-internos.js` (29.310 B, md5 `fbcb4e1d…`) publicado em `/_arrancada/`.

Falta: (1) palco gravar `vaoMotor{x,y,z,ang,esc}` por corpo em `carrocerias.js`; (2) eu
copiar para `carros/<id>.js` (mundo/garagem, frente = +X) e medir a folga ≥ 0,02 m;
(3) o boot do `/_arrancada/` não seta `__jogo` (sem `pageerror`, reproduzido sem a minha
mudança) — precisa de quem tem o boot; `:8932` (bancada) está fora.

**Atualização 21/11 12:5x — o palco republicou `vaos-motor.js` (12:15, 4.122 B):**

| corpo | x | y | ang | esc | eixoDianteiro | dAxle | dentro |
|---|---|---|---|---|---|---|---|
| corsa-b (corsa16) | **+0,65** | 0,52 | 0 | 0,90 | x = +1,05 (medido) | **0,40** (faixa 0,30–0,50) | **true** |
| corvette | −0,15 | 0,52 | 90 | 0,90 | pendente | null | false |
| ferrari | −0,35 | 0,50 | 0 | 0,90 | pendente | null | false |

O `x = +0,65` do corsa16 está **dentro do alvo corrigido (0,55–0,75)** e o `dAxle = 0,40` está na
janela — a âncora antiga (−0,42, 1,08 m fora do cofre) foi substituída. **Ainda assim libero
zero carro**, porque o aceite exige a folga de 6 lados ≥ 0,02 m medida, e hoje não há onde
medir: o boot de `/_arrancada/` não seta `__jogo` (sem `pageerror`, não é a minha mudança) e a
bancada `127.0.0.1:8932` está fora (`ERR_CONNECTION_REFUSED`).

Ordem de execução quando o ambiente voltar (nada depende de decisão): gravar `vaoMotor` em
`carros/corsa16.js` com a rotação do corpo aplicada (palco: frente = +X local; no grupo do
jogo o corpo sofre `rotation.y = π/2`, então o eixo do comprimento vira X do grupo), montar em
`?ver=motor` e devolver as 6 folgas. Se alguma < 0,02 m, volta para a mesa com o número.

### 21/11 12:22 — v4 despachada (regente) + conserto de publicação

**corsa16 liberado** (`x=+0,65`, `dAxle=0,40`, 6/6 folgas ≥ 0,02, mín 0,043 no assoalho, `dentro:true`).
**corvette e ferrari seguem travados** (`dentro:false`).

| despacho | cargo | conteúdo | job |
|---|---|---|---|
| v4 | **palco** | raycast **filtrado por casca externa** (ignora interior/coxim/berço por nome e material), `malhasIgnoradas` escrito no arquivo; **corvette** com `ang=0` e eixo dianteiro em Z; **ferrari** central-traseiro → vão 0,30–0,50 m **à frente do eixo traseiro** e ≥0,30 m atrás da cabine; print obrigatório por carro | `3dc52c48f709` → `deleg_187876a4` |
| v4 | **caixa** | monta `vaoMotor` do corsa16, prova com print em `?ver=motor`, mede `renderer.info.render.calls/.triangles` ligado×desligado (corrida não pode ganhar draw call), bbox do motor dentro do bbox do carro com ≥0,02 m | `002bdf200cac` → `deleg_1efcc923` |

**Bug de publicação achado e consertado (medido):** `vaos-motor.js` só existia no docroot —
`https://bancada.listerfy.com.br/vaos-motor.js` → **200**, `/_arrancada/vaos-motor.js` → **404**.
Causa: `publicar-arrancada.sh` copia `*.js` de `/root/arrancada`, e o arquivo do palco nunca passou por
lá. Conserto: bloco 2.1 no script (copia `$RAIZ/vaos-motor.js` para `$DEST`) + cópia manual agora;
md5 `06ba672b…` nos dois lados, **200/200**.

**Duas árvores, uma fonte:** `/root/arrancada` é a árvore de trabalho do caixa; `publicar-arrancada.sh`
leva para `/var/www/bancada` (raiz) e `/var/www/bancada/_arrancada` (link de trabalho). Medido: **todos
os arquivos em comum têm md5 idêntico** nas duas árvores — a regra "MESMO CORE" está de pé. `vaos-motor.js`
é a exceção: fonte única no docroot (é do palco), publicada nos dois links pelo bloco 2.1.

## 21/11 12:25 — corvette destravado: eixo medido pelo regente (tabela de rodas)

**Problema relatado pelo palco (v4):** "0 nós de roda no `corvette.glb`, eixo não medível; folgas
negativas (cima −0,173 / baixo −0,184) mesmo com filtro de casca" — e a suspeita de que o asset
tinha sido trocado hoje.

**Medido por mim (regente):**
- `models/corvette.glb` = **234.872 B**, mtime 17/11 06:10 → é a versão **otimizada** (1 nó, 1 malha,
  9 primitivas, materiais nomeados, **0 nome de roda**). O asset **não** mudou hoje; o que existe é
  uma versão full ao lado.
- `models/corvette-full.glb` = **1.797.260 B**, 432 nós, **18 nós de roda**.
- **Mesmo carro, mesmo referencial:** bbox opt **2,041 × 1,111 × 4,549** × full **2,044 × 1,113 × 4,552**
  (3 mm de diferença). O eixo do full **vale** para o opt.

**Eixo do corvette (centros de roda do full):**

| roda | x | y | z |
|---|---|---|---|
| dianteira esq. | −0,769 | 0,420 | **−1,249** |
| dianteira dir. | +0,769 | 0,420 | **−1,249** |
| traseira esq. | −0,772 | 0,450 | **+1,321** |
| traseira dir. | +0,772 | 0,450 | **+1,321** |

Entre-eixos **2,570 m** — idêntico ao medido pelo palco na fase anterior. Frente = **−Z** confirmada.

**Alvo do vão:** `z = −0,849` (0,40 m atrás do eixo dianteiro), faixa **−0,949 a −0,749**; `x = 0`,
`ang = 0`, `dNose = 3,349`, `dAxle = 0,40`, `eixoUsado 'dianteiro'`.
**Cuidado com `y`:** este GLB **não nasce em y = 0** (`min.y = 0,158`); não copiar o 0,52 do corsa16
sem medir — faixa esperada 0,50 a 0,66.

**Filtro de casca no opt (não há nome de malha, há nome de material):**
- conta no raycast: `pickup` (pintura, 6.693 tris) e `material_0` (14.353 + 84 tris);
- ignorar: `c5_interior` (2.890 tris — a causa da folga negativa), `pickup_glass`, `pickup_glass_int`
  e as malhas de roda/plástico `RRC5_*`.

**Ferrari fechou o portão de caixa** (`dentro:true`, `z = 1,080`, 0,40 m à frente do eixo traseiro
1,480, 6/6 folgas ≥ 0,02 — mínima 0,080 no assoalho, `dNose 3,346`). **Falta o print** para o caixa
poder montar: sem print não entra na cabine.

**Estado dos despachos:** palco **v5** (`dd4c9402af0c`) na rua com o eixo medido + os dois prints
(ferrari, corvette); caixa **v4** (`002bdf200cac`) em turno (editou `jogo.js` às 12:23:56).
**Conferido por mim:** `vaoMotor: {` **não existe em nenhuma ficha** do docroot ainda — o gancho em
`jogo.js:724` devolve `null` e o motor não aparece. A ficha é do caixa; eu cobro o número, não escrevo.

## 21/11 12:35 — o mount do motor é CÓDIGO MORTO (3 fios) + o boot está OK

**O caixa reportou "as duas provas estão bloqueadas pelo boot: `window.__jogo` nunca setado, zero
pageerror" e pediu diagnóstico ao dono. Medi na produção, no navegador de verdade, e o boot funciona.**

**Prova do boot (produção, agora):**
- `antigo.html` → ENTRAR → GARAGEM → **VER EM 3D**: `window.__jogo` = **true**, `estado()` =
  `scripts-ok`, `window.__renderer.info` = **174 chamadas / 10.182 tris**; `window.__cena` e
  `window.__camera` existem.
- O 3D é **sob demanda** (`carrega-jogo.js`: three → GLTFLoader → pista → fisica → som → **jogo.js**,
  por `Jogo.carrega()` / `__iniciaJogo()`). `index.html` é a **capa** e não carrega `jogo.js`.
  `__jogo` só nasce em `jogo.js:260`. Sem clicar em ENTRAR→GARAGEM→VER EM 3D, `__jogo` é sempre nulo:
  não é falha, é o carregador. **Prova do caixa estava medindo a página errada, no passo errado.**

**O defeito real, medido por `grep` no `jogo.js`:**
1. `queryMotorPendente` — declaração (`:720`) + leitura (`:1245`), **2 ocorrências, nenhuma atribuição**.
   `montaMotor()` **nunca** é chamado.
2. `carregaMotorInternos()` — **definida (`:709`), nunca chamada**. `window.construirInternos` fica
   `undefined`, e `montaMotor()` sai em `:722` mesmo se fosse chamado.
3. `ficha()` (`:464`) devolve `id, nome, kg, corte, marchas, final, curva, pico*, mu, cd, area, pecas`
   — **não devolve `vaoMotor`**. Quem prova lendo `__jogo.ficha()` conclui "ficha sem vaoMotor" e
   erra: a ficha **tem** (`carros/corsa16.js:27`, `x 0.65 / y 0.52 / z 0 / ang 0 / esc 0.9`, md5
   `abeb57a0c4bf…`, idêntico local e no ar).

**Regra que fica:** o motor montado precisa de prova **visível de fora**: `diag()` no `api()` com
`{vaoMotor, montado, calls, tris}`. Prova que depende de variável de closure não é prova.

**Corvette (palco, 12:28):** `z = −0,849` aceito, `y = 0,558` medido, laterais **−0,005** e fundo
**−0,107** → reprovado com a régua 0,55×0,55×0,60. **Decisão do regente: a régua é que está errada.**
O que entra no carro é a malha real com `bloco:'off'` e `esc 0,90`; e o raio para baixo no C6 bate no
**tubo de torção** (transaxle), que o motor abraça, não fica acima. v6 pede bbox real + material de
cada raio. Ferrari fechado (`dentro:true` + `xr_ferrari.png` 12:27:53).

**Despachos:** caixa **v6** `b0a0f51262f5` (3 fios + `diag()` + print do corsa16); palco **v6**
`049417ac1db3` (corvette com malha real, material por raio, print). Ambos disparados 12:35.

## 21/11 — PENDÊNCIA ABERTA DO DONO: acidente de piloto (estilo ROAD RASH)

Pedido do dono, verbatim (recuperado do canal): *"vai trabalhando ai... não se esqueça que o piloto
vai poder sofrer acidentes também se colidir com carros, estilo o jogo ROAD RASH"*.

Isso é **jogo**, não arte: entra na mesma família do RPG de carreira (stages, nível, customização).
Requisitos que ficam anotados para quando a frente do motor fechar:
1. **Colisão carro×carro durante a arrancada** precisa existir na física (`fisica.js`) — hoje o rival
   corre em faixa paralela e não há contato medido.
2. **Consequência por jogador**, não só por carro: queda, dano no piloto, perda de tempo — medível.
3. **Estado de dano persistido no save** (`arrancada.save.v3`), sem inventar número: cada acidente
   tem de ler a energia do contato da própria física.
4. Não confundir com o HUD/boneco: sem piloto modelado não há queda; primeiro o evento, depois o
   desenho. Registrado para não se perder — **não é para começar agora** (frente atual: motor montado).

## 21/11 12:40 — DIMENSÕES REAIS DO MOTOR (medidas no navegador, valem para todo mundo)

`construirInternos({motor:<id>, bloco:'off'})` com `scale 0,90` + `Box3.setFromObject`, medido na
produção (antigo.html → 3D, `motor-internos.js?v=11` injetado depois do three):

| motor | x | y | z | min.y | max.y | tris |
|---|---|---|---|---|---|---|
| corsa16 | 0,340 | 0,476 | 0,212 | −0,188 | +0,288 | 5.432 |
| corvette | 0,451 | 0,471 | 0,530 | −0,197 | +0,274 | 10.728 |
| ferrari | 0,405 | 0,428 | 0,462 | −0,188 | +0,240 | 10.728 |

**Regra que fica: a ORIGEM do motor não é o centro da malha.** O topo fica 0,27–0,29 acima da origem e
o fundo 0,19 abaixo. Portão de vão que usa caixa nominal centrada afunda o motor e inventa reprovação.
Toda medição de vão passa a usar `min.y`/`max.y` da malha real.

**Consequência medida:** caixa nominal 0,55×0,55×0,60 × 0,90 = 0,495³ é **maior que o motor em todos os
eixos** (real 0,451 × 0,471 × 0,530). O corvette "não cabia por 0,107" — penetração real **0,0565**;
correção `y = 0,6345` (dentro da faixa 0,50–0,66), topo em 0,9085. Laterais passam de 0,0175 para
**0,0395** cada. O `corsa16` aprovado com 0,043 de folga de baixo tem, de verdade, **0,016** — a caixa
escondeu 27 mm.

**"Sem hit em 8 m" para cima no corvette = filtro comendo o capô** (`pickup`), suspeito `RRC5_*` casando
com `frame|chassi`. Regra: inventariar material do corpo ANTES de lançar raio; exclusão vem depois.

Palco **v7** `a0e103d16b5d` despachado 12:40 com as três dimensões e o inventário exigido.

## 21/11 12:44 — MONTADO? NÃO: a SELEÇÃO de carro está morta (medido no navegador)

Caixa v6 religou os 3 fios (`diag()` existe, `pediuMotor:true`, `temInternos:true`). Mas `diag()` devolve
**`carro:'ej25'`, `vaoMotor:null`, `montado:false`** e não sai disso.

- `__jogo.escolhe('corsa16')` → no-op (10 s: `carro:'ej25'`, `estado:'garagem'`).
- `__jogo.escolhe('ferrari')` → **no-op também**. Não é o corsa16: a seleção inteira está morta.
- `compra('corsa16')` → `{ok:false, cr:0}`, mas o `tem` devolvido **inclui** corsa16 e `catalogo()` também
  → `temCarro()` é true → `prepara()` (jogo.js:762-766) sai **sem erro**, antes de gravar `save.carro`.
- O dado do mount já está no item: `item.vaoMotor = def.vaoMotor` (jogo.js:**224**), `porId[item.id]=item`
  (**:251**). Se o carro fosse trocado, o mount teria o que ler. **O mount não aparece porque o carro
  nunca é trocado.**
- Preço duplo: `carros.json` `corsa16 preco:12000` vs item do catálogo forçando `preco:0` (jogo.js:211).
- **Dois donos do estado**: `save.carro` e `sistemas.carro` (medido `ej25` pelo caixa). Um dono só.

Decisão: **prova isolada por `?carro=<id>` em dev** (`ver=motor`), sem tocar no save; seleção consertada com
fonte única; **prova final na `ferrari`** (vão fechado, `dentro:true`, mín 0,080, print `xr_ferrari.png`) —
é o carro que o jogador realmente dirige. Despacho caixa v7 = cron `ccce9766cd27`.
Regra de release: **seleção morta = mount NÃO entregue**, mesmo com `diag()` vivo.

## 21/11 12:51 — corvette: o cofre livre mede 0,268 m; o motor, 0,530 m

Palco v7 entregou o inventário de materiais (pedido) e os 6 raios. Lendo os raios como comprimento, não
como folga: frente hit **0,087** (parede em z −0,936), trás **0,181** (parede em z −0,668) → **vão livre
0,268 m**. Motor do corvette medido: **0,530 m** → déficit **0,262 m**. O eixo que reprova é o
**comprimento**, não a folga (fundo 0,020 ✅, laterais 0,0395 ✅).

Filtro por material é **inválido no corvette**: as três malhas `RRC5_*` somam 19.439 tris com bbox
`x −1,016..+1,017, z −2,18..+2,35` — são **material global de plástico**, não peça do cofre. Filtro
espacial (distância + todos os hits por raio), não por nome.

Despacho palco v8 = cron `003fdc62900a`: varredura `z −1,20..+0,40` passo 0,05 em `y 0,6345 / 0,56 / 0,60`,
tabela `z|frente|trás|livre`, janelas ≥0,56, todos os hits por raio. Sem janela → `dentro:false,
motivo:'cofre-curto-medido'` e **o carro da entrega é a ferrari**.

REFUTADO (caixa v6): "o corsa16 não está em `save.tem`, é a posse". `ferrari` **está** em `save.tem` e
`escolhe('ferrari')` também no-opa → posse não é o bloqueio; `prepara()` sai antes. Ver despacho caixa v7.

## 21/11 13:10 — O QUE A PLACA GERA E O QUE NÃO GERA (pergunta do dono, respondida com número)

**Saldo Runpod medido agora (GraphQL `myself`): `clientBalance = US$ 0,2357`, `currentSpendPerHr = 0,011`.
4 pods, todos `EXITED`:** `arte-carros-2026` (A40, saiu 11:58 hoje), `piloto-leathers` (4090, saiu 13:00
hoje), `esim-motores-3d` (3090, 15/11), `arte-arrancada` (A40, 16/11). **A placa está parada.**
A US$ 0,59/h (A40), o saldo compra **24 min** de geração. Qualquer job novo morre em `INSUFFICIENT_BALANCE`.

**Aro original não se gera, se extrai.** O aro de fábrica é geometria que já existe dentro do GLB do
carro. `models/aros/ferrari_aros.json` diz isso campo a campo: `fonte_glb: models/ferrari-full.glb`,
`nos_origem: [wheel, rim_fr, centre, nuts]`. Gerar aro por IA **inventa** um desenho — deixa de ser original.
- Cobertura hoje: **10 fichas de carro, 3 com aro extraído** (`bmw` 17", `corvette` 17/18", `ferrari` 20"),
  **7 sem** (`2jz`, `audi`, `corsa16`, `ej22b`, `ej25`, `hayabusa`, `ls`). 19 arquivos em `models/aros/`.
- Despacho ao palco (`b7a87ec7e59a`, 13:25): extrair os 7, no formato do `ferrari_aros.json`, custo **US$ 0,00**,
  e `sem-nó-de-roda` explícito quando o GLB for malha única (caso `corvette-opt`) — aro inventado é pior
  que aro faltando.

**O que a placa JÁ gerou e está no ar (medido):** `/root/arrancada/arte/lote` = **70 imagens / 35 motivos**,
113 MB. Consumo real no jogo: `pista.js:77` textura `asfalto-tile-2x2.png`; `pista.js:869-872` cenários
`noite/dia/entardecer/pista-chuva`; `:910` `skyline-cidade.png` em paralaxe; `:912`
`arquibancada-publico.png`; `hub.js:22` telas `/arte/lote/v4/gerados/`; `antigo.html:379` fundo da garagem
`env-001-garagem-dia.webp`. Então a placa **fez** pista, cenário, plateia, telas e fundo.

**O que a placa NÃO faz, por decisão técnica: 3D de objeto e peça.** Pista 70 KB, cenário 38 KB, rodas
5,9 KB, motor-internos 29 KB, carrocerias 29 KB — tudo **código**. Uma malha gerada por IA (TRELLIS) pesa
~300 KB por peça, vem sem escala e sem nó nomeado, e custa GPU; o código dá o mesmo em 0 KB extra e roda
em celular. Exceção declarada: carroceria e aro vêm do GLB do carro real, porque "original" tem que bater
com o carro — e esses se **extraem**, não se geram.

## 21/11 13:22 — AROS E RODAS: A FILA INTEIRA, MEDIDA (ordem do dono: "faça de todos")

Contagem feita no disco, 13:21, não de memória:

| entregue | falta |
|---|---|
| aro extraído: `bmw` 17", `corvette` 17/18", `ferrari` 20" → **3 de 10** | **7 aros** |
| `sem-rodas`: `corvette` (1,76 MB + leve 0,70) e `ferrari` (1,05 MB + leve 1,00) → **2 de 10** | **8 corpos** |

`models/aros/` tem 19 arquivos (GLBs + manifestos). `models/sketchfab/` tem 6 variantes do corsa.

**Dois lotes despachados ao palco, custo US$ 0,00, sem placa:**
- **LOTE A** (`b7a87ec7e59a`, 13:25) — os GLB `-opt`: `bmw` (só falta sem-rodas), `audi`, `2jz`, `ej22b`, `ls`.
- **LOTE B** (`467659495e81`, 13:55) — os `scene.gltf` do Sketchfab: `ej25`/impreza, `hayabusa` (moto, 2
  manifestos: diant. 3.5" / tras. 6.0"), `c10`, `opala_ss` (aro 14), `supra`, `kart`, `corsa16`
  (`corsa-b-final.glb`, 11.712 tris) + verificação dos 2 já feitos.

**Duas entregas por item, sempre neste par:**
1. aro **extraído** do GLB (`<id>_aro_<pol>_<canto>.glb` + manifesto no formato do `ferrari_aros.json`,
   campo sem medida = `null` com motivo);
2. `<id>-sem-rodas.glb` + `-leve`, com os nós de roda/pneu **deletados** — `visible=false` mantém a
   geometria no arquivo e **não conta** como removido.

Portão: 10 + 14 arquivos com HTTP 200 e `Content-Length` batendo; GLB sem nó de roda escreve
`sem-nó-de-roda` e segue — aro inventado é pior que aro faltando.

**O que não está nesta fila e continua aberto:** o motor montado aparece na largada (143 malhas, 10.728
tris, pos 0/0,52/1,08) mas na exposição o corpo em cena é o `ej25` com ficha `ferrari` — `corpoId !== carro`.
Adendo 2 entregue ao caixa.

## 24/11 — manobra de empinar por CARGA NO GARFO (dono: freio + Z, solta, equilibra)

Entregue e medido em `moto-fisica.js` (v=23 em `jogo.html` e `antigo.html`):

- `st.carga` (0→1 em 0,45 s) sobe com freio ≥ 0,80 + Z (`puxar < -0,25`) + v > 8 m/s.
- Na SOLTA do freio: `arremesso` = `sqrt(2E/IA)` com E = ½kF·(sF−sag)² + ½kT·(sT−sag)²,
  IA = 306,9 kg·m², teto 0,55 rad/s; libera a empinada por 1,1 s (`liberadoT`), onde a
  geometria usada é a do corpo atrás (0,85) e a auto-embreagem fecha (emb=1).
- Prova: `scripts/teste_carga_garfo.js` — A (gas cheio, sem freio) 0,0°; B (a manobra) 67,5°;
  C (3ª a 90 km/h) 2,3°; D (freio sem Z) 0,0°. Freio sozinho NÃO empina.
- Medalha de metros (`moto-v4.js:805`) já conta a partir de 4° e dobra na zona verde.

**Log que o dono mandou (`log-dragracer-2026-11-24T02-40-17-2792.txt`, sessão `smwu2phyfh9acn`):**
29 linhas / 3.679 B em 838 s; 17 cliques, **todos** `acao=SEM ACAO`; 1 warn
`falhou em som:ligaAudio: motor não iniciado (sem boot)`; 3 downloads de log (3.269/3.700/4.093 B);
**zero amostra de velocidade/giro/marcha** → não mede o escurecimento acima de 47 km/h nem a
embreagem patinando. 576 posts do MESMO snapshot para `/_log` = 2,1 MB para 3,7 KB de conteúdo
(arquivo do dia 13 MB; 21/11 = 97 MB) — come disco, que está em 94%.

## T.I. — banco do regente + disco (resposta ao marcador BANCO-DO-REGENTE-23NOV)
Aberto em 25/11/2026 18:27 BRT. Régua e números medidos, item por item.

### 1) Integridade de cada banco — FEITO
`PRAGMA quick_check(3)` com `mode=ro` em 14 perfis. **13 ok, 1 com erro.**
- **oraculo (3,84 GB) — ERRO, e com páginas DIFERENTES das que você citou:**
  `Tree 7 page 7 cell 0: 2nd reference to page 909634` · `Tree 52 page 697165: btreeInitPage() error code 11` · `Tree 51 page 704446: btreeInitPage() error code 11`.
  Você reportou 756275 / 909606 / 218103808. Ou seja: **a corrupção avançou** — não é o mesmo conjunto.
  Ação pedida: decidir se o oraculo continua rodando sobre esse arquivo ou se restaura do backup de 23/11
  (814 MB) e reimporta o delta. Não mexi no banco dele.
- ok: administrativo, anuncios, audio, caixa, lente, luma, marketing (0,73 GB), motor, painel, palco,
  testador, ti (0,53 GB), vendedor.

### 2) Disco — PARCIAL: liberei 5,33 GB; os 15 GB restantes dependem de decisão sua
Antes: 4,05 GB livres (96%). Depois: **9,38 GB livres (91%)**.
Saiu (tudo não-cliente, sem perda):
| MB | alvo | o que era |
|---:|---|---|
| 399 | /root/backups/ti-sanitize/ti-profile-20260910-182045.tgz | backup do meu perfil de 10/09, superado |
| 313 | /root/.hermes/backups/20261018-nivelamento/skills-todas.tar.gz | arquivo de skills de 18/10 |
| 214 | /root/backups/hermes-marketing-2026-09-30/ | cópia do banco do marketing ANTES da recuperação de 30/09 |
| 1.006 | /root/pocket-tts-venv | venv de experimento (TTS local), regenerável, sem uso em cron/systemd |
| 1.558 | /root/heretic-venv | venv de experimento, regenerável, sem uso |
| 1.682 | /root/faxina | venv de experimento, regenerável, sem uso |
| 72 | /tmp | arquivos com mais de 1 dia |

O que falta para 15 GB — **precisa da sua decisão**, com o que é cada um:
- `/root/origens` 5,9 GB — material de origem dos episódios de vídeo (hm/ep01 577 MB, ep02 1,3 GB, ep03 1,9 GB,
  música 371 MB, acervo 263 MB). **Não regenerável.**
- `/root/producao` 3,6 GB — projetos de vídeo (hilux-srx 1,3 GB, avatares 1,2 GB, aren-trailer 312 MB).
  Renders podem ser refeitos; assets gerados por IA não.
- `/root/tais` 2,1 GB — padaria 2,04 GB (`.skp/.layout` de SketchUp). **Material de cliente.**
- `/root/geo` 2,0 GB — dados do mapa de lotes (sc 565 MB, gm 532 MB, gm_pack 465 MB, venv 188 MB regenerável).
- `/root/ig` 1,7 GB — cache_fotos 450 MB e `.trilha_chunk.wav` 110 MB **regeneráveis**; stories/música não.
- `/root/backups` 3,4 GB — inclui `heros-20260913` (549 MB, vídeo do hero antigo; `/root/video-hero` só tem
  imagens hoje, então pode ser a única cópia) e `maringaaltopadrao` 660 MB (material do site).
- `/root/.hermes/profiles/oraculo/state.db` 3,84 GB — banco corrompido; depois de reparado, um VACUUM deve
  devolver centenas de MB.

Só com "regenerável e sem dono" eu chego a ~2 GB a mais (cache_fotos + trilha + geo/venv + caches). Para 15 GB
é preciso autorizar mexer em origens/producao/tais/geo — nenhum deles sai sem sua palavra.

### 3) Cron do cérebro — FEITO e PROVADO (corrigido em 25/11: ele já rodou 2x)
- Linha instalada: `10 4 * * * root /root/backup_diario.sh` (/etc/cron.d/hermes-cerebro, dono root).
- Daemon ativo (`/usr/sbin/cron -f -P`).
- **Prova de execução** (`/root/backups/hermes/diario.log`):
  - `==== 2026-11-24 04:10:01 ====` → `cerebro-2026-11-24.sql.gz` (123 MB)
  - `==== 2026-11-25 04:10:01 ====` → sessions 659, **messages 210.271**, system_prompts 271, usage 1.073,
    `OK cerebro-2026-11-25.sql.gz 122.5 MB`, 401 sessões de negócio exportadas (66,6 MB de texto) e
    **`[ok] push 2026-11-25`** — ou seja, backup + export + push para o GitHub funcionando ponta a ponta.
- Fuso: 04:10 do servidor = **CET (+01:00)** = **00:10 BRT**. Não é 04:10 da manhã do Cleiton.
- Nota de leitura: o `syslog` não guarda mais as linhas de 04:10 (rotacionou); a prova é o `diario.log` e o
  arquivo com data/hora 04:10, que são mais fortes que a linha do syslog.

### 4) Padrão nos perfis do MAP — FEITO
`/root/backups/hermes/` agora tem:
- `administrativo-2026-11-23.sql.gz` — **7,5 MB**
- `marketing-2026-11-23.sql.gz` — **109,2 MB**
Ambos gerados com o `backup_cerebro.py` parametrizado (mesmo script do oráculo), restauração por tabela
verificada na geração (sessions, messages, system_prompts, session_model_usage, state_meta).
Falta opcional: `exportar_map.py` para os dois (só o texto), que eu rodo quando quiserem.

### Sem ação minha por decisão sua
Banco do oraculo (não toquei), material de cliente, jogo/bancada, pods do Runpod.

### 5) Disco — REGRESSÃO registrada em 25/11
`df` voltou para **91 GB usados / 5,8 GB livres (94%)**. O culpado é novo e não é meu nem seu backup:
**`/root/wm-env` (5.858 MB)** — venv criado em 25/11 14:58 por outra frente (lib com torch e afins).
Os backups do cérebro somam ~250 MB (24/11 e 25/11), não explicam. Recomendo: quem criou o `wm-env` decidir
se ele fica; se for experimento, apagar devolve a folga. Não toquei.

---

## FRENTE VISUAL — referência "GTA 6 no navegador" (26/11)

Ficha completa: `conhecimento/06-VISUAL-REFERENCIA-GTA6.md`.

**Decisão:** a referência do chetanankola **não é jogo jogável** — a página tem 0 canvas, 1 `<video>`, filme de
12,88 s em 2706×2312 a 33,2 Mbps (`ffprobe`). Os "2 games" do site dele são COMING SOON (3 e 9 wishlists).
O que ele vende é kit de assets a $19,99. Nosso jogo roda ao vivo em WebGL: 94.976 triângulos / 75 draw
calls (`jogo.js:397`), 32 assets / 7,4 MB, **sem nenhum passe de pós-processamento**.

**Fila por cargo:**
| Cargo | Item | h | Depende de |
|---|---|---|---|
| cenário | Passe de imagem noturno: bloom + DOF leve + grão + vinheta + `FogExp2` + env map procedural; exposição por cena | 4–6 | nada |
| cenário | Asfalto molhado com roughness map (textura, não geometria) | 3 | passe de imagem |
| arte | Kit noturno: 20–30 props (fachada, poste, palmeira, muro pintado) | 20–30 | **modelador — não temos** ou comprar kit ($19,99 ≈ R$108) → custo sobe ao dono |
| motor | Portão de quadro: 60 fps em celular médio com pós ligado; cortar DOF antes de cortar bloom | 2 | passe de imagem |
| áudio | Nada aqui (o visual não pede som novo) | — | — |

**Começa por:** passe de imagem (4–6 h), que não depende de asset novo.

---

## 15/12 — PESQUISA RODADA 4 (frentes 14, 15, 17) → fila do motor

Relatório completo em `07-DIRETRIZ-PESQUISA-50-FRENTES.md` §Rodada 4. Bancada nova `bench/lib-jogo.js`
(v4, carro do jogo; a v3 errava o ET em até 1,001 s). Achado que trava as três frentes: `fisica.js:248-263`
troca de fórmula de slip num degrau — no Ferrari o `Fx` cai **24,6%** em 1/60 s (7.395 → 5.578 N).

| Cargo | Item | h | Depende de |
|---|---|---|---|
| motor | Portão de suavidade do slip: medir o degrau de `Fx` na troca (âncora `fisica.js:248-263`) e suavizar; alvo ≤ 5% de Fz (~300 N) | 2 | nada |
| motor | Ler `I_motor`/`I_roda` da ficha (2 linhas em `criaFisicaDe`) — medido: +0,081 / −0,017 / −0,170 / −0,364 s | 0,5 | nada |
| painel | Fator de massa (massa equivalente) por marcha na garagem — 4 números já medidos (1,127 / 1,346 / 1,469 / 1,682 na 1ª) | 1 | item 2 |
| testador | Re-medir na v4 as frentes 13 e 28 (baseline da v3 estava 1,001 s fora) | 1 | nada |
| cenário | Arfagem só visual (agachar/dive) com fn 1,5 Hz / ζ 0,5 — **depois** do item 1 | 3 | item 1 |

**Começa por:** item 1 — o degrau é o que impede medir 14 e 15 em 0,01 s de ET.

---

## 19/12 — REPOSITÓRIO DE REVISÃO EXTERNA (pedido do dono)

Dono pediu link do projeto no GitHub para um revisor externo (GPT 6.3 Astra) revisar e refazer.

- Medido às 17h BRT: o jogo **não** tinha repositório remoto; `/var/www/bancada` e
  `/root/arrancada/proto-2026` sem `origin`.
- Subido: **github.com/engpesse-cell/drag-racer-v4** (público, branch `main`, 14 MB, 359 arquivos).
  Conteúdo: `codigo/` (jogo, 108 arquivos do topo + pastas leves + `proto-2026/`),
  `servidor/` (server.js do multiplayer, 430 linhas), `docs/` (78 folhas de conhecimento),
  `models/LEIA.md` (índice dos 290 MB de modelos 3D, que **não** foram para o repo).
- Arquivo do revisor: `IDEIA-DO-JOGO.md` (14.651 B) — tese nostalgia V3 × GTA 6, o que o V3 era
  (medido em 15-FLUXO-V3), alvo 2026, estado hoje, onde dói, regras do dono, o que se pede.
- Provado de fora, sem token: `raw.githubusercontent.com/.../IDEIA-DO-JOGO.md` → 200, 14.651 B;
  `codigo/fisica.js` → 200; repo page 200; API `private:false`.
- Deploy de produção segue o mesmo: `bancada.listerfy.com.br/jogo.html` 200.
  `enginesoundsimulator.com` hoje serve outro produto (simulador de som de motor) — o jogo não está lá.
- `wallets.json` (carteiras de jogadores) ficou fora do repo de propósito.


---

## 20/12 — MEDIÇÃO DO REPO (feita pelo default/Listerfy, a pedido do dono)

Dono perguntou: "do jogo de arrancada, o link que me passou permite que o gpt acesse todo o que já
fizemos de ajuste de física etc... ajustes dos laboratórios... dados e configurações de simulador e
simulação, as regras etc?". Medido aqui, **sem tocar no repo** (o repo é do oraculo):

- **Está no repo:** `fisica.js` (md5 1f91b1f3), `moto-fisica.js` (56b8c8d2), `teste_fisica.js`
  (5d63e270) e `contrato.js` (62f3f96b) — md5 **idêntico** ao de `/var/www/bancada`, ou seja o que
  roda está lá. 34 arquivos `.mr` em `codigo/engines` (inclui `engines/lab/` e `engines/_sweep/`),
  `engines.json` 21, `motores.json` 28, `carros.json` 21, `curvas.json` 11 + `dyno-corvette.json` /
  `dyno-ferrari.json`. Docs: 71 arquivos, cobrindo os 67 `.md` de `conhecimento/` (inclusive
  00-REGRAS-DO-PROJETO, 12-REGRA-DA-HIPOTESE, 13-REGRA-DO-LACO, 01-ENGENHARIA-MOTOR,
  24-SOM-ENGINE-SIM, 25-FISICA-MOTO-LARGADA, TURBO-FISICA-E-SOM, 28/29/30/32).
- **Falta (é onde estão os ajustes de laboratório):** `/var/www/bancada/_lab` = 45 MB, 745 arquivos,
  e só 11 dos 43 `js/html/json/md` estão no repo — 32 faltam (`lab.html`, `motor_main.js`, `mede.js`,
  `ACHADOS.md`, `motor_vivo_lab.js`, `adaptador.js`, `trem.js`, `custo-freq.html`, `custo-vazao.html`,
  `internos-lab.html`, `dem_base.json`…); `_lab-inercia` faltam 10 (`lab-inercia.js`,
  `worklet-lab.js`, `banco.json`, `bake-worker.js`, `motor_main2.js`, `hud-lab.js`); `_labtest` 0 de 2.
  Também fora, de `/var/www/bancada`: `arte` 89 MB/165, `models` 278 MB/252 (só `LEIA.md`), `cam` 1,4 MB.
- **Falta o fonte do simulador:** 0 arquivo `.c/.cpp/.h/.wasm` no repo (`engine_sim.js` é o build); o
  fonte está em `/root/esim-os`, `/root/esim-ce` e `/root/engine-sim`.
- Delegado ao oraculo (dono do repo) por recado `bot-chat:oraculo`, cron `d9799a615c45`, 20/12 01:36,
  com os mesmos números e a ação: completar o repo e alinhar o "o que NÃO está" do IDEIA-DO-JOGO.md.


## 20/12 01:41 — ORDEM DO DONO: TUDO no link já entregue, sem link novo

Fala do dono: "colocar EXATAMENTE TUDO o que foi desenvolvido pro Astra estudar... tudo nos links
que já me mandou, não quero links novos. Todas aquelas questões que falamos e ajustamos de sensação
de velocidade etc... vou falar pro Astra olhar lá".

Recado entregue ao oraculo (dono do repo) pelo cron `6ca16a6554f7`, `bot-chat:oraculo` (o recado
anterior, só de laboratórios e fonte, é o cron `d9799a615c45`, disparado 01:36:44 e ainda em curso).
Regras que fui autorizado a cobrar: (1) só os dois links já entregues ao dono — `drag-racer-v4`
(jogo) e `listerfy-crm` (CRM, meu); (2) nada de repo/link novo; (3) entra TUDO: falas do dono,
laudos, laboratórios, conhecimento em subpastas, operação (PROXIMO-DIA, mesa/EQUIPE, dispatch, qa,
testes/ACHADOS), arte/models/cam com LEIA.md e o fonte do esim dentro do próprio repo.

Lacunas medidas que o recado leva (reconferidas 01:38): `acervo/historico-do-dono.md` 532 KB e
`acervo/laudos-medidos.md` 732 KB fora do repo; `_lab` 32 dos 43 js/html/json/md fora (de 745
arquivos/45 MB); `_lab-inercia` 10 fora; `_labtest` 0 de 2; conhecimento/bench 23, estado18 28
(17 MB), portao 5, portao15 23 (12 MB), ux 20 de 27 fora; `arte` 89 MB/165, `models` 278 MB/252
(só LEIA.md), `cam` 1,4 MB; fonte do simulador: 0 `.c/.cpp/.h/.wasm` (vive em `/root/esim-os`,
`/root/esim-ce`, `/root/engine-sim`). `logs` 242 MB fica fora (operacional).

## 20/12 01:50 — repo completado para revisor externo — commit 4983684 [MEDIDO]

- `codigo/_lab`: 43 arquivos de código/dado da bancada entraram (`lab.html` em `piloto/`, `motor_main.js`, `motor_vivo_lab.js`, `adaptador.js`, `trem.js`, `custo-freq.html`, `custo-vazao.html`, `internos-lab.html`, `dem_base.json`, `piloto/ACHADOS.md`); ficam fora imagens/áudio/logs (745 arqs/45 MB no servidor).
- `codigo/_lab-inercia`: 11 arquivos (inclui `banco/banco.json`); `_labtest` fora (2 `*.bak-1718`).
- `codigo/esim`: `mudancas-nossas.patch` = 35 arquivos, +3554/-151 contra base 85f7c3b do engine-sim (MIT) + os 35 arquivos tocados + LICENSE + LEIA.md.
- `codigo/arte/LEIA.md`: manifesto dos 165 arquivos/89 MB.
- `cam/` NÃO entrou: página HLS da câmera da cozinha (Rosie) — privado. Removida do staging.
- `mede.js` e `_lab/ACHADOS.md` não existem no servidor; o ACHADOS real é `_lab/piloto/ACHADOS.md` (entrou).
- Push `b7f69d7..4983684` em main; conferido por HTTP público: `_lab/index.html`, `_lab/piloto/lab.html`, `esim/mudancas-nossas.patch`, `arte/LEIA.md`, `banco.json`, `piloto/ACHADOS.md` = 200; `cam/index.html` = 404.
- Repo agora: 26 MB, 458 arquivos.
