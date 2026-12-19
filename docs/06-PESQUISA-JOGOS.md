# 06 — PESQUISA DE DESENVOLVIMENTO DE JOGOS (varredura de 16/11)

Feito porque o dono cobrou o óbvio: **estávamos construindo um jogo sem ter feito a varredura de
conhecimento.** O que segue é o catálogo, por domínio, com a marca do que se aplica a ESTE jogo
(arrancada 3D no navegador) e a fonte. `AGORA` = entra na fila desta semana · `DEPOIS` = quando
abrir a fase · `JÁ` = o projeto já faz.

---

## 1. Laço de jogo, tempo e determinismo

| técnica | por que | estado |
|---|---|---|
| **Passo fixo + acumulador + interpolação** (Gaffer, "Fix Your Timestep", 2004) — simular a 60/120 Hz fixos, renderizar livre, interpolar entre estados | sem isso a física **difere 10–30%** entre 30 e 60 fps, dá *tunneling* e o replay não reproduz. É exatamente o nosso defeito medido hoje: 12 s reais = 13 m no headless | **AGORA** |
| **Trava anti-espiral** (clamp do delta em ~0,25 s, teto de passos por quadro) | sem clamp, uma trava de 1 s dispara 60 passos e o jogo "explode" | **AGORA** |
| **Determinismo por semente** (mesma entrada = mesmo ET, sempre) | é o que permite ranking justo, replay e teste A/B de peça | **AGORA** |
| **Timestep de áudio desacoplado** (AudioWorklet com 128 quadros; nunca acoplar som ao render) | estalo e atraso de som vêm de acoplar áudio a quadro | **AGORA** |
| **Interpolação visual separada do estado** (renderizar posição interpolada, física no estado) | remove tremor do HUD/câmera em baixo fps | **AGORA** |

Fontes: <https://github.com/raduacg/game-mechanics-optimizations/blob/main/06_fixed_timestep.md> ·
<https://gamedev.stackexchange.com/questions/187660/fixed-timestep-game-loop-why-interpolation>

## 2. Render e orçamento de quadro (web)

| técnica | por que | estado |
|---|---|---|
| **Meta de ~100 draw calls por quadro no celular** | é a régua prática do mercado; acima disso o custo de CPU por chamada domina | **AGORA** |
| **InstancedMesh** (mesma geometria) e **BatchedMesh** (geometrias diferentes, mesmo material) | plateia, cones, placas, árvores: tudo isso é 1–2 calls | **AGORA** |
| **Merge de geometria estática** (`BufferGeometryUtils.mergeGeometries`) | arquibancada, muro, cerca: dezenas de meshes → 1 | **AGORA** |
| **LOD** (níveis por distância) + **impostor/billboard** para o fundo | fileira de trás não precisa de malha completa | **AGORA** |
| **Frustum culling por bloco** (agrupar objetos em blocos com bounding box própria) | corta o que está fora de quadro sem custo de objeto | **AGORA** |
| **Oclusão** (queries) | só quando houver muito objeto atrás de objeto | DEPOIS |
| **Atlas de textura / array texture** e **KTX2** para compressão | menos troca de material = menos calls; KTX2 corta memória de textura | **AGORA** (ao ligar texturas) |
| **Draco/Meshopt** na geometria | GLB de 1,8 MB do Corvette pode cair muito | **AGORA** |
| **`renderer.info`** como régua (calls, triângulos, texturas, programas) | medir antes de otimizar; `console.table` no laço | **JÁ** (usar sempre) |
| **Dispose de recursos** (geometria, textura, render target) ao trocar de tela | trocar de carro/tela sem dispose vaza memória e o celular mata a aba | **AGORA** |
| **Pooling** de objetos (não criar/destruir por corrida) | menos GC, sem engasgo no meio da largada | **AGORA** |
| **`mediump` no celular, menos `varying`, `mix()/step()` no lugar de `if` divergente** | shader mais barato no mobile | DEPOIS |

Fontes: <https://www.utsubo.com/blog/threejs-best-practices-100-tips> ·
<https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-performance/SKILL.md>

## 3. Animação — inclusive a variação que o dono cobrou

| técnica | por que | estado |
|---|---|---|
| **Fase própria por agente** | sem isso a plateia pulsa em sincronia (efeito "respiração") | **JÁ** (prova) |
| **PERÍODO próprio por agente** (não só fase: 2,5–6 s sorteados) | com fase igual e período igual, o ciclo volta a sincronizar depois de algumas voltas | **AGORA** — era a variável que faltava |
| **Mais de um clipe por agente, com "cooldown"** (idle → acena → idle → pula, sorteado por janela de tempo) | é o que faz parecer gente e não autômato | **AGORA** — era a segunda variável que faltava |
| **Mistura (blend) entre clipes**, não troca seca | transição dura aparece de longe | **AGORA** |
| **Animação aditiva / secundária** (balanço da cabeça, ombro, peso de um pé) sobre o clipe base | dá vida sem clipe novo | DEPOIS |
| **Animação procedural** (esteira/roda girando por velocidade, suspensão por curva) | roda que "desliza" é o defeito nº 1 de jogo de carro | **AGORA** |
| **Atualização amortizada por distância** (longe atualiza a 10 Hz, perto a 60) | CPU constante com multidão grande | **AGORA** |
| **State machine por agente** (idle/reação/comemoração), não `if` no laço | previsível e testável | **AGORA** |
| **Animation LOD** (menos ossos/peças longe) | custo cai sem perder leitura | DEPOIS |

Fontes: <https://www.csd.cs.cmu.edu/sites/default/files/phd-thesis/CMU-CS-09-148.pdf> (variação de
comportamento em multidão) · <https://playermotion.games/answers/animation-lod-for-crowds> ·
<https://doc.babylonjs.com/features/featuresDeepDive/animation/advanced_animations>

## 4. Game feel / "juice" (o que faz o jogo parecer bom)

| técnica | por que | estado |
|---|---|---|
| **Resposta ao toque no mesmo quadro** (input → mudança visível < 100 ms) | acima de ~100 ms o jogador sente o controle "molengo" | **AGORA** |
| **Buffer de input** (guardar o toque que veio 100 ms antes da hora) | troca de marcha não se perde | **AGORA** |
| **Coyote/anistia de janela** para ações críticas (largada, troca) | perdoa 1–2 quadros e o jogo parece "justo" | **AGORA** |
| **Hitstop/congelamento curto** no impacto (2–6 quadros) | peso e leitura do evento | DEPOIS |
| **Screen shake curto e limitado** (com teto de amplitude) | impacto; exagerar = enjoar | **AGORA** (com teto) |
| **Partículas e fumaça na largada** (pneu cantando) | feedback do que a física está fazendo | **AGORA** |
| **Números que "contam"** (ET subindo, recorde batendo) | dá peso ao resultado | **AGORA** |
| **Som casado com o evento** (corte, troca, pneu) | metade do game feel é áudio | **AGORA** |
| **Câmera com antecipação** (olhar um pouco à frente da velocidade) | velocidade sentida, não só mostrada | **AGORA** |

Fonte: <https://egmatic.com/blog/how-to-make-your-game-feel-good> ·
<https://en.wikipedia.org/wiki/Game_feel>

## 5. Tela, UI e primeiros 10 minutos

| técnica | por que | estado |
|---|---|---|
| **FTUE: ensinar o essencial, chegar no divertido rápido** (Retention D1 é a métrica) | jogador decide em minutos; tutorial longo mata | **AGORA** |
| **Tutorial sem parecer tutorial** (aprender fazendo, 1 mecânica por vez) | o dono odeia texto de ajuda; a tela ensina | **AGORA** |
| **HUD em DOM, nunca dentro do canvas** | legibilidade, zoom do usuário, acessibilidade | **JÁ** |
| **Contraste ≥ 4,5:1, alvo ≥ 44 px, foco de teclado visível** | regra da casa, medível | **AGORA** |
| **Estados obrigatórios por tela**: carregando, vazio, erro, sem áudio, offline | tela muda = jogo quebrado na cabeça do jogador | **AGORA** |
| **Microcopy com causa** ("sem áudio: permissão negada") não "?" | confiança | **AGORA** |
| **Uma tela = layout + estado no save + medida** | regra de produção do projeto | **AGORA** |
| **Transição de tela curta (≤ 0,28 s) por papel** | já feito no anti-slop; manter | **JÁ** |
| **Onboarding com 1 carro e 1 corrida** | ensina o laço principal sem menu cheio | **AGORA** |

Fontes: <https://create.roblox.com/docs/production/game-design/onboarding> ·
<https://h-idris.com/blog/game-onboarding-design>

## 6. Áudio

| técnica | por que | estado |
|---|---|---|
| **Buses de mix** (motor, efeitos, UI, voz) com volume por bus | permite abaixar UI sem matar o motor | **AGORA** |
| **Ducking** (motor abaixa quando há voz/UI importante) | clareza sem perder o ronco | **AGORA** |
| **Faixa dinâmica** (perto/longe, RPM → camada) | som que respira com o jogo | **JÁ** (camadas medidas) |
| **Autoplay bloqueado**: só inicia em gesto do usuário; retomar após pausa | regra de navegador; ignorar = som mudo com cara de bug | **AGORA** |
| **AudioWorklet** para síntese; nunca `setInterval` | estalo/atraso | **JÁ** |
| **Custo por bloco medido** (ms/bloco) | orçamento de quadro | **AGORA** |

Fonte: <https://gamedev.dou.ua/blogs/mobile-audio-challenges-and-their-solutions> ·
<https://splice.com/blog/dynamic-game-audio-mix>

## 7. Arquitetura, dados e balanceamento

| técnica | por que | estado |
|---|---|---|
| **Config data-driven** (carro = 1 arquivo; peça = catálogo) | já é o padrão do lab; muda sem deploy de código | **JÁ** |
| **Save versionado + migração** (`save.v2` → `v3`) | atualização não zera o jogador | **AGORA** |
| **Telemetria local** (ET, reação, marcha, erro) para balancear com número | balanceamento por planilha é adivinhação | **AGORA** |
| **A/B com uma variável isolada** | o dono já exige isso no lab | **JÁ** |
| **Curva de dificuldade por tempo-de-jogo**, não por número de corridas | 89 min de progressão é a régua atual | **JÁ** |
| **Catálogo de peças com efeito explícito** (preço novo/usado, condição) | já existe no lab | **JÁ** |

Fonte: <https://www.gamedeveloper.com/design/telemetry-supported-game-design> ·
<https://sevencastles.games/turning-data-into-design/>

## 8. Produção (por que o jogo "não fica pronto")

| técnica | por que | estado |
|---|---|---|
| **Vertical slice**: uma fatia completa (1 carro, 1 pista, todos os sistemas, arte final) antes de escalar | é o que o dono pediu sem usar o nome: "jogo pronto com um carro" | **AGORA** |
| **Definição de pronto por eixo, com número** | sem isso "100%" é opinião | **JÁ** (esteira) |
| **Escopo congelado por fase** | trocar de escopo a cada 20 min mata a fatia | **AGORA** |
| **Orçamento por sistema** (draw calls, ms, MB) | otimizar depois de pronto custa 5× | **AGORA** |
| **Teste jogável a cada entrega** (loop de QA clicado) | já existe na bancada | **JÁ** |

Fonte: <https://xsolla.com/blog/funding-101-the-impact-of-the-vertical-slice> ·
<https://ltpf.ramiismail.com/prototypes-and-vertical-slice>

## 9. Corrida de arrancada — especificidade do gênero

| técnica | por que | estado |
|---|---|---|
| **Árvore de largada real**: pré-stage, stage, 3 âmbares a 0,5 s, verde; *foul* (vermelho) se sair antes | é a mecânica central do gênero; sem foul não há tensão | **AGORA** |
| **Reaction time medido do verde ao movimento** (0,000–0,500 s) | é o número que o jogador persegue | **JÁ** (mede `reacao`) mas **falta o foul** |
| **"Rollout"/profundidade de stage**, *deep stage* | detalhe que separa sim de jogo | DEPOIS |
| **ET + MPH + 60 ft + 1/8 e 1/4** no resultado | é a linguagem do esporte | **AGORA** (60 ft já sai) |
| **Christmas tree com delay box** e dial-in | modo avançado | DEPOIS |
| **Fumaça de pneu, cheiro de borracha (áudio), calor** | leitura do que a física faz | **AGORA** |

Fontes: <https://en.wikipedia.org/wiki/Christmas_tree_(drag_racing)> ·
<https://play.google.com/store/apps/details?id=com.OswaldGames.Dragtree>

---

## O que isso muda na fila (resumo executivo)

1. **Passo fixo + determinismo** — é o defeito medido hoje (12 s = 13 m no headless). Primeiro da fila.
2. **Orçamento de quadro explícito**: ≤ 100 draw calls no celular, ≤ 2 calls para a plateia, ms por
   subsistema medido e publicado.
3. **Variação de multidão com período próprio + múltiplos clipes + cooldown** (a variável que o dono
   apontou) — já aplicada na prova.
4. **FTUE**: um carro, uma corrida, ensinar sem tutorial, chegar no divertido em < 60 s.
5. **Árvore de largada com foul** + resultado com 60 ft / ET / MPH — é o gênero, não enfeite.
6. **Dispose/pooling/save versionado** — o que evita o jogo "morrer" depois de 10 min no celular.
