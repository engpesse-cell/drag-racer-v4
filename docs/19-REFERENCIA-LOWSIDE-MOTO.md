# 19 — REFERÊNCIA LOWSIDE (moto) — o que copiar e o que não

Origem: dono mandou o reel em `#versão-motos` em 20/11/2026 (17:2x).
Link: `https://www.instagram.com/reel/Dfutd5Zp4_2/` · baixado em `/root/reel_moto/reel.mp4`
(1280×720, 30 fps, 279,42 s, 34,7 MB — download por `yt-dlp`, o embed não foi necessário).

## 1. Ficha do post

| campo | valor |
|---|---|
| conta | @racesimcentral (Race Sim Central, LLC — Chicago; Tim Wheatley, ex-iRacing / Motorsport Games / Straight4) |
| seguidores | 3.000 · 620 posts |
| curtidas / comentários | **78 curtidas · 4 comentários** (só 4 — o reel é devlog para nicho, não peça de engajamento) |
| data | 14/11/2026 (6 dias antes do envio) |
| legenda | "It's REALLY hard to get AI opponents to properly ride the track, react to other AI, react to the player, react to crashed bikes, react to traffic, but I'm getting there. You can wishlist LOWSIDE on Steam. #gamedev #bikeracing · Supported by @simcraft #ad" |
| jogo | **LOWSIDE** — Steam app **5493460**, "2026", só wishlist, sem janela de lançamento |
| build no vídeo | texto queimado no canto: **`LOWSIDE ALPHA V0.7D`** |

Ficha do produto (Traxion, 06/11/2026): até **49 rivais**, corridas de até **40 voltas**, escolha de
composto de pneu, **3 circuitos + 1 freeway com tráfego**, IA "agressiva" que encosta, pega vácuo e
pode ser reduzida; HUD ajustável com **retrovisor virtual opcional**; editor de pista em
desenvolvimento (Steam Workshop possível). Estilo low-poly + física acessível; controle imita
**No Second Prize (Amiga, 1992)**, onde o mouse inclina a moto.

## 2. Frame a frame (56 quadros amostrados de 5 em 5 s + zoom de HUD)

| tempo | tela | texto queimado / HUD |
|---|---|---|
| 0:00–0:10 | POV de moto em freeway de deserto, low-poly chapado. Tanque, guidão e **os dois retrovisores** no quadro | `10/26` (P10 de 26 pilotos) · `1/5` (volta 1 de 5) · painel: `6 GEAR · 215 MPH · 1 LAP` · rodapé `LOWSIDE ALPHA V0.7D` |
| 0:15–0:30 | mesma POV, reta; cato e placa de beira | painel `6 · 215 MPH` → `6 · 229 MPH` |
| 0:35–1:00 | reta contínua, tráfego ao fundo | painel congelado em **`6 · 215 MPH`** |
| 1:10 | **P3/26, volta 2/5**; placar: `1 D. MOROZ 2:06.7 · 2 B. IGWE +2.5 · 3 T. WHEATLEY +3.1 (azul) · 4 M. PEDERSEN +1.2`; `LEADER 2:05.283 · PLAYER 2:04.793` | jogador **1,9 s mais rápido** que o líder na melhor volta |
| 1:40 | **P4/26** — M. PEDERSEN passou o jogador | mesmo placar, ordem trocada: a IA ataca de volta |
| 2:10–2:40 | **P2/26**, volta 2→3 | `LEADER 4:04.6 · PLAYER +3.0` |
| 2:53 | pórtico **`FREEWAY`** + banner `simcraft`; **ônibus escolar amarelo na pista** | tráfego = obstáculo real, na mesma faixa |
| 3:03 | carro escuro com lanternas acesas na faixa do jogador | desvio |
| 3:10–3:55 | retas longas, cactos, carretas; **moto da IA visível no retrovisor** | `FALL 46° LEAN 1°` / `LEAN 5°` / `LEAN 11°` |
| 4:00–4:25 | gameplay final | painel `6 · 215 MPH · 3 LAP` |
| 4:27–4:39 | bumper: **`PRESENTED BY simcraft`** (logo espiral laranja/amarelo), fundo desfocado | fim |

**Um take só, sem corte.** A detecção por diff de quadro (script `quadros-e-cortes.py`, passo 12) achou
só 6 picos acima de média+6σ, em 13,2 s · 59,9 s · 173,1 s · 177,5 s — todos são **objetos passando**
(placa, pórtico, ônibus), não corte. 4 min 24 s de jogo contínuo, câmera de guidão, sem narração.

## 3. O método (o que faz parecer jogo caro sem produção)

1. **A máquina está no quadro.** Tanque, guidão, painel digital e os dois retrovisores aparecem na
   POV o tempo todo. O jogador nunca "flutua": ele está montado.
2. **Três réguas de leitura simultâneas**: painel (`marcha · mph · volta`), placar (`P/RIDER/GAP`,
   `LEADER/PLAYER` com melhor volta) e inclinação (`FALL 46° LEAN n°` + leque de linhas com vermelho).
3. **Tráfego como conteúdo**: ônibus, carros e carreta na mesma faixa criam o "quase" que dá velocidade.
4. **Cenário barato, densidade alta**: low-poly chapado + objetos de beira (cactos, placas, pórtico)
   em série. É literalmente a lição que o próprio autor declara na entrevista: *"é tão importante ter a
   beira da pista repleta de objetos assim"* (Traxion, 06/11).
5. **Campo grande com ordem que troca**: 26 pilotos na pista; o jogador sobe P10 → P2 em ~90 s e é
   rebaixado para P4 em 1:40 e P3 em 3:00. A prova de que a IA reage está no placar, não na fala.
6. **Uma frase de custo zero**: o reel não tem locução; a narrativa é o placar.

## 4. O que MEDI no áudio — e é a brecha

Medido em `audio.wav` (16 kHz mono, vindo do AAC 40 kbps do próprio reel):

- **Fala:** 4 min 31 s sem narração. A única frase do vídeo é **"RaceSim Central is sponsored by
  Simcraft"** aos **4:30** (faster-whisper small, com e sem VAD, mesmo resultado).
- **Pico espectral dominante:** **400–414 Hz em 58 das 60 janelas de 1 s** (anomalias em 1:02 → 140 Hz
  e 2:45 → 166 Hz). O tom não anda.
- **RMS:** −18,3 a −16,6 dB em todo o vídeo (>±0,5 dB).
- **Autocorrelação do envelope:** pico de **0,825 em período de 1,0 s** = batida regular de loop.

Conclusão medida: no reel, o áudio é **trilha musical de fundo** — não existe som de motor acompanhando
o giro. Numa moto em 6ª indo de 215 a 229 mph o RPM muda e o tom teria de varreler; ele fica parado.
**Não afirmo que o jogo não tem som motor** (não testei o jogo): afirmo que o reel não vende som.

## 5. O que MEDI no painel — e é o aviso

Amostrei o painel em 12 tempos (10 s a 230 s, de 20 em 20 s): **marcha 6 em todas**, e **215 mph em 10
das 12 amostras** (229 mph aos 30 s; 215 nas outras 11). Ou seja: de ~0:50 em diante a velocidade
**congela em 215 mph** enquanto a contagem de voltas sobe 1 → 3 e o campo se reordena.

Não sei a causa (HUD em WIP, dado fixado para o vídeo, ou o piloto realmente manteve o topo). O que
importa para nós: **a peça vende IA, não física**. Se copiarmos o visual sem copiar número coerente,
viramos o mesmo defeito que já corrigimos (skill `trem-de-forca-em-jogo-de-corrida`).

## 6. Nossa lacuna, com arquivo e linha

`/root/arrancada/cameras.js:216-227` — o plano `cockpit` existe, mas: *"A casca do GLB não tem
interior: a câmera fica rente ao para-brisa vendo pista + um pedaço do capô, e o vidro é escondido."*
O `painel` (linha 170-176) não é POV: é plano externo baixo com o HUD do jogo na frente.

Ou seja: **hoje o nosso POV não tem máquina dentro do quadro** — nem painel, nem retrovisor, nem
guidão. É exatamente o que sustenta o LOWSIDE e é o que a versão-motos precisa ter.

## 7. Decisão (regente, 20/11)

**Copiar 3 coisas:**
1. **Kit de cockpit de moto** ancorado na câmera (tanque + guidão + 2 retrovisores + cluster digital +
   indicador de inclinação). Mesh separado do GLB da moto — não tentar cavar interior no GLB.
2. **Leitura tripla na tela**: cluster (marcha/km-h/volta) + placar com GAP e melhor volta + inclinação
   (`FALL nn° LEAN nn°`). O placar já existe no HUD novo; falta o de inclinação.
3. **Tráfego na pista** como obstáculo: ônibus/caminhão/carro na faixa. Custo de arte quase zero
   (os 9 veículos do acervo) e é o que dá o "quase".

**Não copiar:**
- Trilha estática no lugar de motor: no nosso jogo o som de motor **é o produto** (`som-worklet.js`,
  camadas medidas em `02-SOM.md §8`). Nossa POV tem que gritar RPM, não música.
- Velocidade congelada no painel: nosso número tem que casar com o trem de força
  (`trem-de-forca-em-jogo-de-corrida`).

**Custo/fonte:** referência é pública e gratuita; nenhum crédito de IA gasto nesta análise (nenhuma
chamada paga — download por yt-dlp, frames por ffmpeg, leitura por visão local).

## 8. REA — tentativa de 20/11: não existe artefato (bloqueado, com prova)

Ordem do dono: "joga esse jogo dele e faz reverse engineering com o REA". Resultado:

```
store.steampowered.com/api/appdetails?appids=5493460
  release_date = {coming_soon: True, date: "2026"}
  demos        = None      <- nenhum demo publicado
  packages     = None      <- nenhum pacote comprável/baixável
  type         = game      <- app de jogo, não demo
```

- SteamDB: `ReleaseState = prerelease`, "missing the access token" (nem manifesto público existe).
- Sem página no itch.io, sem playtest aberto, sem build em `racesimcentral.net/?s=lowside`
  (só ficha de banco de dados e "Box Scan").
- Logo: **não há binário, bundle, APK ou WASM para abrir.** O único artefato entregue é o vídeo.
  Apontar o REA para a página do Instagram devolveria scripts do Instagram, não do jogo — não se faz.
- Estado da ferramenta agora (`rea doctor`, 20/11): `healthy: false` — Node 22.23.2 ok, mas **sem motor
  de análise** (Hopper, Ghidra, IDA, jadx ausentes). Hopper é macOS; Ghidra/IDA/jadx teriam de ser
  instalados quando houver artefato. Rota JS/WASM (`analyze-javascript-application`,
  `analyze-web-bundle`, `inspect-wasm-artifact`) funciona hoje, sem motor nativo.

**Rota no dia em que o build aparecer** (decisão já tomada, para não perder tempo):
1. Build Unity IL2CPP (Windows) → `open_binary` + recuperação de `global-metadata.dat`
   (`inspect_managed_artifact`); instalar Ghidra antes (grátis, só download).
2. Build Unity WebGL / JS → `analyze_javascript_application` + `inspect_wasm_artifact` (WABT), hoje já.
3. Qualquer um → strings/candidatos para constantes de física (marcha, RPM, ângulo de queda) e
   comparação com o que medimos no vídeo.

**Vigia armado:** `scripts/vigia_lowside.sh` → cron `13b6fc540d8a`, a cada 6 h, entrega neste tópico,
silencioso quando nada muda. Ele compara `coming_soon / demos / packages / price / metacritic` e fala
na primeira mudança. Baseline gravado em `estado/lowside_build.json`
(`{"coming_soon": true, "data": "2026", "demos": null, "metacritic": false, "packages": null, "price": null}`).

Enquanto isso, o REA que **é possível** é black-box sobre o vídeo — e é o que a seção 2 a 5 deste
documento faz: comportamento observável (entrada → saída), sem tocar em código, ativo ou marca dele.

### 8.1 O ancestral também não roda daqui (20/11, 18:0x)

`No Second Prize` (1992) — o jogo que o próprio autor declara homenagear e cujo controle de mouse diz
afinar — está publicado como jogável no navegador em
`racesimcentral.net/no-second-prize/?sim=play`. Tentei rodar de verdade: a página carrega (título
"PLAY NO SECOND PRIZE ONLINE"), o emulador é **js-dos** e ele morre em **`UNEXPECTED ERROR OCCURED...`**
com o rodapé "Can't start emulator look browser logs for more info" — o navegador headless não entrega
o que o js-dos exige (SharedArrayBuffer/isolamento de processo). `curl` direto na URL devolve **403**
(Cloudflare). Conclusão: nem o ancestral é jogável daqui sem um navegador com janela e headers COOP/COEP.
