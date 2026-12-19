# 18 — REFERÊNCIA: sentido de velocidade (2 vídeos · 25 min · 18/11)

Fonte: dois áudios que o dono mandou no `#telas` (12:19 e 12:00 de fala contínua), transcritos em
`/tmp/a1.txt` (275 falas) e `/tmp/a2.txt` (263 falas). É o mesmo dev construindo um jogo de corrida
com câmera de **dashcam** em Unreal Engine 5: parte 1 = construir o carro e a sensação de velocidade;
parte 2 = mapa, tráfego, IA, corrida. Narração em inglês dublada; trechos com ruído no
transcrito — o que está abaixo é o que se sustenta em duas ou mais passagens.

A pergunta que o vídeo responde é a nossa: **por que o carro do jogo não parece rápido?**

## 1. Os mecanismos que ele usa (com o minuto)

| # | Mecanismo | O que ele diz / faz | Min |
|---|---|---|---|
| 1 | Largura de faixa real | FH5 cabe ~3 carros por faixa; GTA V 2,5–3; na vida real ~1,5. Os jogos alargam para perdoar o jogador e é isso que mata a velocidade | 02:05–02:46 |
| 2 | Pista reconstruída de dado real | Recreatou uma estrada real (curvas de 100 km) com heightmap + ~6 mil decais; guard-rail, linha, cerca | 01:03–01:45 |
| 3 | Farol com **IES texture** | Luz genérica em jogo "não é realista"; IES carrega a distribuição real da lâmpada e a luz se espalha como no mundo | 03:40–04:10 |
| 4 | **Câmera dashcam (POV no para-brisa)** | Subiu a câmera de terceira pessoa para cima do para-brisa: "é a identidade do jogo". Bodycam/dashcam = imersão de graça | 06:31–07:04 |
| 5 | **Imperfeição / artefato de câmera** | Jogo é matemático, perfeito demais; plugin de pós-processo com grão, compressão, imperfeição → parece filmado com câmera real → perigoso | 07:24–07:57 |
| 6 | **Partículas na lente** | Poeira/inseto batendo na câmera do jogador; "ajuda a sentir a velocidade" | 07:59–08:12 |
| 7 | **Motion blur** | "Sobe em todos os jogos, mas em corrida é crucial para a velocidade" | 08:12–08:21 |
| 8 | **Tremor + micro-jitter por velocidade E RPM** | "Outra coisa que muitos jogos esquecem e eu não sei por quê; dá muito mais peso ao ir" | 08:21–08:35 |
| 9 | Perigo com consequência real | Carro na contramão, cervo aleatório na pista: se acerta, morre. "Corrida nunca tem consequência; sem consequência não é divertido" | 08:50–10:20 |
| 10 | Slow-motion + nitro com duração limitada | Habilidade de escolher quando; nitro acaba, obriga a parar no posto | 10:35–11:04 |
| 11 | **Som para tudo** | Vento, trilha de 6 faixas, motor — "a coisa mais difícil, e é o que faz virar jogo" | 11:29–12:05 |
| 12 | Medidores 3D que reagem à luz e **pulam** | Painel modelado em 3D modular; o pulo do ponteiro ajuda o sentido de velocidade | 08:31–08:43 (p2) |

Do segundo vídeo, o que serve de método: tráfego com **perfil de comportamento por carro** (em vez do
"cérebro" único que faz tudo andar como robô), e **largada por piscada de farol** em vez de 3-2-1
(09:32–10:25). Nada disso é o nosso problema hoje (não temos tráfego), mas a ideia de *perfil por
veículo* vale para o rival quando ele tiver 2+.

## 2. Nosso estado medido (o que já está e o que não está)

| Mecanismo | Nosso build (`/root/arrancada`) | Prova |
|---|---|---|
| POV/painel | **tem** — plano `cockpit` a 1,05–1,25 m, FOV 62 | `cameras.js:216-230` |
| 10 planos de câmera + takes | **tem** — lado, painel, rasante, traseira, rodas, paralela, chegada, cockpit… | `cameras.js:148-250` |
| FOV que abre com a velocidade | **não tem** — FOV é constante por plano (15,03° / 28 / 36 / 41 / 42 / 21°) | `cameras.js:164,174,181,188,195,202,214` |
| Tremor contínuo (velocidade/giro) | **não tem** — mão livre de 1,2 cm em seno + solavanco só de **evento**: largada 1,0, troca 0,22 | `cameras.js:321-327`, `jogo.js:1082,1093,1204` |
| Motion blur | **não tem** — 0 ocorrências em qualquer `.js` do jogo | grep |
| Grão / vinheta / artefato de câmera | **não tem** — nenhum passe de pós-processamento no projeto (sem EffectComposer/shader pass) | grep |
| Partículas | **tem** — 2.000 em pool, 1 draw call, nascem da física (`slip`, `patinando`) | `particulas.js:1-30` |
| Partículas na lente | não tem (só fumaça/borracha/faísca/confete no chão) | `particulas.js:37-41` |
| Som de vento (ar) | **não tem** — a camada chamada "vento" no código é **rolagem**: ruído cortado a 190 Hz, teto de 0,5 × 0,09 = −27 dBFS, e satura em 144 km/h (v/40). É rumble de pneu, não é ar | `som-worklet.js:285,532-537` |
| Nitro com duração | **tem** — `jogo.js` (11), `hud.js` (17) | grep |
| Consequência (quebrar motor) | **planejado, não feito** — T6/T7 (combustível e nitro sem enriquecimento detona) | `ESTEIRA.md` frente TURBO |

## 3. O que NÃO se aplica (e por quê)

- **Largura de faixa / tráfego / cervo / policial**: somos 402 m em duas faixas fechadas. Perigo aqui
  não vem de obstáculo aleatório, vem de **quebrar o motor** (T6/T7) — é a nossa tradução de
  "consequência real".
- **Mapa de 100 km com heightmap**: fora do MVP (a `ESTEIRA` fechou pistas 3D por cidade).
- **Farol IES**: a pista é de dia e a iluminação já está decidida na direção de arte; no máximo o IES
  entra se e quando houver corrida noturna.

## 4. O risco medido desta frente

O FOV do plano `lado` **não é livre**: 15,03° é o ponto eleito que deixa o carro em 43,7% da largura e o
par de carros dentro da faixa livre do HUD, medido em 6 formatos de tela (`cameras.js:52-78`). Abrir o
FOV com a velocidade **encolhe o carro** e desfaz esse enquadramento aprovado. Portanto a abertura de
FOV vai **só na POV/cockpit**, onde não há enquadramento composto; no `lado` entram tremor e som, que
não mexem na composição.

## 5. Decisão — ordem e horas

| # | Onda | Item | h | Por que primeiro |
|---|---|---|---|---|
| V1 | 1 | **Som de vento** (camada que cresce com v, 0 → cheio a 200 km/h, sob a voz do motor) | 3 | É o cue mais barato de velocidade que existe e o único canal 100% vazio hoje |
| V2 | 1 | **Tremor contínuo por giro + velocidade** (no `lado` 1–2 mm; no `cockpit` 4–6 mm), separado do solavanco de evento | 3 | O vídeo chama de "o que todo jogo esquece"; mexe só em `cameras.js`, não no enquadramento |
| V3 | 2 | **FOV que abre na POV/cockpit** (+8° a 200 km/h, curva quadrática) | 2 | Imersão barata, sem tocar no framing medido |
| V4 | 2 | **Partículas na lente** (poeira/graxa rara, só acima de 80 km/h) | 4 | Reusa o pool de 2.000 existente; 1 draw call a mais no máximo |
| V5 | 3 | **Grão + vinheta + leve artefato** (passe de tela cheia) | 8 | É o que faz parecer filmado; exige o primeiro passe de pós-processo do projeto |
| V6 | 3 | **Motion blur** (radial por velocidade) | 8 | O mais caro; só depois do V5 existir o passe |

Total 28 h. V1+V2 (6 h) já mudam o feel e não tocam em enquadramento aprovado.

## 6. V1 executado nesta rodada (18/11) — som de vento

Feito em `som-worklet.js` (camada nova, 6 filtros biquad + envelope + rajada), medido por
`qa/banco_vento.js` (DSP determinístico em Node, sem placa de som — mesma receita do `banco_turbo.js`):
motor **mudo** (PCM de zeros na fila, porque o worklet cala sem PCM), torcida/pneu zerados.

| Medida | Antes (no ar) | Agora | Leitura |
|---|---|---|---|
| Vento a 200 km/h | −52,3 dBFS (pico 0,013) | **−18,2 dBFS** (pico 0,522) | saiu do inaudível: fica ~3,7 dB sob o motor (−14,5 dBFS) |
| Vento a 60 km/h | −59,9 dBFS | −38,9 dBFS | sussurro na largada, cresce com v² |
| Banda de ar (420–6.500 Hz) vs grave (<200 Hz) a 200 km/h | **−27,6 dB** (só rumble) | **+12,0 dB** | agora é ar, não rolagem |
| Pico do mix com motor a plena carga | 0,142 | 0,530 | sem clipar (teto 1,1) |
| Custo por bloco | 0,227 ms | 0,458 ms | +0,23 ms de 2,67 ms de orçamento (8,6%) |

**Não publicado**: som só se aprova de ouvido, em aparelho real (o headless não sobe AudioContext), e
`bancada.listerfy.com.br` é a bancada do dono — aguardando o go/no-go dele para subir. Os ganhos ficam
em dois números (`1,25` corpo e `0,62` chiado, `som-worklet.js` linha do mixer) se ele achar alto.
