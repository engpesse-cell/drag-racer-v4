# IDEIA DO JOGO — ARRANCADA (DRAG RACER V4)

Escrito em 19/12/2026 por ordem do dono, Cleiton Pesse, para o revisor externo
(GPT 6.3 Astra) ler **antes** de revisar e refazer o projeto.

Ordem de leitura: este arquivo → `README.md` (mapa do repositório) → `docs/15-FLUXO-V3-E-FILA.md`
e `docs/00-REGRAS-DO-PROJETO.md`.

Rótulo usado em toda frase factual:
`[MEDIDO]` = foi lido no arquivo/código/site nesta data · `[FONTE: ...]` = documento do projeto ·
`[INFERENCIA]` = leitura, não medição.

---

## 1. Em uma frase

Arrancada 3D no navegador, em português do Brasil: o jogador escolhe o carro, prepara,
para na faixa ao lado de um rival (IA ou outra pessoa), acende a árvore de largada, troca
as marchas na mão e passa a linha. O jogo tem de entregar a **nostalgia do Drag Racer V3**
com o que **2026** permite — e o que 2026 permite, aqui, é multiplayer de verdade,
som de motor sintetizado ao vivo e 3D em tempo real sem instalar nada.

---

## 2. A tese do dono (19/12/2026)

Palavras do dono, registradas:

> "Um drag racer v4 atual 2026 com multiplayer e tal."
> "Se eu tentar criar um jogo sem essa bagagem em tempos atuais de GTA 6 e tentar
> concorrer com o GTA 6 é óbvio que vou perder, por isso tenho que ir na linha da nostalgia."

O que isso fixa como decisão de produto:

1. **O adversário não é o GTA 6.** Não é mundo aberto, não é missão, não é mapa de 70 km².
   É uma reta, uma árvore e dois carros. A comparação com AAA de orçamento de bilhão
   é perdida por definição e não é onde o jogo quer ser comparado.
2. **O ativo que já existe é a memória.** Quem jogou o V3 em 2010 já sabe o loop, já sente
   falta dele e não precisa de tutorial para entender "largar no verde, trocar na hora".
3. **2026 não é enfeite.** É o que o V3 não podia ter e agora é barato: 3D em WebGL,
   som do motor calculado pelo motor simulado (não gravação), duelo online com o relógio
   do servidor, celular sem instalar, ranking que ninguém trapaceia porque é re-simulado.
4. **O jogo vende nostalgia, mas tem de virar tema de conversa de 2026** — ou seja,
   multiplayer e desafio entre pessoas, não só campanha contra bot.

---

## 3. Por que a nostalgia ganha (leitura da frota)

`[INFERENCIA]` Quem jogou Drag Racer V3 no AddictingGames em 2010 tinha 12–20 anos;
hoje tem 28–36. É adulto com 5 minutos livres no celular, não com 150 GB de disco e
40 horas para investir. O V3 oferecia:

- sessão de **2 a 4 minutos** do abrir ao resultado, com uma decisão importante por segundo
  (quando acender, quando soltar, qual marcha, quanto de nitro);
- **zero instalação**: era um portal de navegador, abria no clique;
- **consequência**: o dinheiro é seu, o carro é seu, e o "pink slip" coloca o carro dele
  na mesa. Era aposta de verdade, não recompensa de fase.

O jogo de 2010 era limitado por tecnologia, não por falta de ideia: era 2D por ângulo,
falso, sem física de pneu e sem rival humano. A nostalgia que interessa não é regredir
ao Flash — é **o mesmo loop com o que a máquina de hoje aguenta**.

---

## 4. O que o Drag Racer V3 era, de verdade (medido, não de memória)

`[FONTE: docs/15-FLUXO-V3-E-FILA.md, levantado em 17/11/2026 a partir da página oficial do
jogo no AddictingGames (release 16/02/2010): descrição + "INSTRUCTIONS"]`

| Item do V3 | Como era |
|---|---|
| Menu raiz | Duas portas: **ARCADE** ("pitting any car of your choosing to any other car") e **CARREIRA** (comprar carro, correr por dinheiro ou pelo título do carro, preparar, subir de rank, desbloquear carros mais rápidos e exóticos) |
| Antes da corrida | O jogador **digita a distância** da corrida |
| Tipo de racer | **fun** · **wager** (aposta em dinheiro) · **pink slip** (o carro do perdedor troca de dono) |
| Preparação | Menu por categoria de peça, tudo comprável (motor, câmbio, pneu...) |
| Largada | Espaço no **verde**; **setas cima/baixo** trocam de marcha |
| Progressão | Rank sobe, libera carro |

Outros dois traços medidos no V3 pela revisão de UX de 18/11/2026
`[FONTE: docs/ux/REVISAO-UX-11-TELAS-18-11.md, 17 telas extraídas do vídeo do V3]`:

- o caminho principal **não tem um único botão com moldura** — o item é linha de texto,
  o selecionado ganha peso e um painel ao lado diz o que ele faz; a ação primária é
  uma palavra grande (CONTINUE);
- o jogo abre com **"PRESS SPACE TO SKIP"**: o teclado é o controle, dito no primeiro segundo.

---

## 5. Onde queremos chegar (alvo 2026)

Ordem de prioridade. Cada item existe para sustentar o anterior.

1. **Loop do V3 de pé e obrigatório.** ARCADE × CARREIRA; distância digitada; rival escolhido;
   fun / wager / pink slip; peças por categoria; setas/teclas para trocar; rank que desbloqueia carro.
   `[FONTE: docs/15-FLUXO-V3-E-FILA.md §2 — tabela de lacunas medida no nosso código]`
2. **Multiplayer 1×1 real.** Quem manda é o relógio do servidor: os dois largam no mesmo instante,
   o jogo não simula o rival online, **recebe** a posição dele. Existe sala, convite, código.
   `[FONTE: codigo/online.js, servidor/server.js — protocolo hello → pair → race_start → tick → result]`
3. **Carro como personagem.** Ficha real (potência, torque, massa, relações de marcha, fonte),
   peça comprada muda o número, o número muda o ET. Nada de "carro genérico com skin".
   `[FONTE: docs/11-DADOS-REAIS.md, docs/03-SISTEMAS-CARROS.md]`
4. **História por contexto.** O jogo não é só 402 m: cada fase tem superfície, distância,
   exigência de carro, elenco e chefe — 8 contextos propostos (Brooklyn, Copacabana,
   Golden Gate, Rota 66, Tóquio, Dubai, Saara, evento profissional).
   `[FONTE: docs/10-MODO-ESTORIA-E-CONTEXTOS.md]`
5. **Celular primeiro.** Abre em segundos no iPhone, sem instalar, sem login obrigatório,
   áudio só depois de um toque (política do navegador).
6. **Ranking que se sustenta.** Pontuação por re-simulação no servidor: o cliente envia
   input (setups, tempos de troca), o servidor refaz a passada e valida. Trapaça não paga.
   `[FONTE: docs/22-PECAS-3-FRENTES.md §4, docs/ESTEIRA.md]`

O que **não** está no alvo: mundo aberto, trânsito livre como modo principal, perseguição
policial, história com cutscene longa, passe de batalha, energia, gacha.

---

## 6. O que já existe hoje (`[MEDIDO]` em 19/12/2026, 17h BRT)

| O quê | Número |
|---|---|
| Jogo no ar | `https://bancada.listerfy.com.br/jogo.html` — HTTP 200, 38.453 B |
| Entrada do site | `https://bancada.listerfy.com.br/` — HTTP 200, 18.296 B (tela inicial mínima; o 3D só baixa ao apertar JOGAR) |
| Domínio `enginesoundsimulator.com` | HTTP 200, 28.164 B — hoje serve **outro** produto: um simulador de som de motor (14 layouts, sintetizado ao vivo no navegador). O jogo **não** está nesse domínio |
| Pasta de produção | `/var/www/bancada/` — 746 MB, 96 arquivos js/html/css/json no topo |
| Código-fonte neste repo | `codigo/` — 13 MB, 300+ arquivos (todos os `.js/.html/.css/.json` do topo + pastas leves) |
| Catálogo de carros | `codigo/carros.json` — **21** fichas; **2** marcadas `jogavel` e `inicial` (Ferrari 458 Italia, Corvette Z06); a moto Hayabusa tem ficha própria em `codigo/carros/hayabusa.js` |
| Motores | `codigo/motores.json` — **28** |
| Motor de física/som | `codigo/engine_sim.js` (916 KB, wasm do Engine Simulator) + `codigo/fisica.js`, `codigo/cambio*` — o som sai do evento do motor, não de trilha |
| Modelos 3D | 252 arquivos, 290 MB em `models/` no servidor — **não estão neste repo**, índice em `models/LEIA.md` |
| Multiplayer | servidor Node+ws próprio, `bancada-online.service` **active/running**, porta 8787, rota `/rt`; `servidor/server.js` (430 linhas); cliente `codigo/online.js` |
| Física medida (bancada de linha de comando, 17/11) | BMW E36 ET 17,27 s · Audi B2 16,78 s · EJ25 15,61 s · Corvette 14,94 s · Ferrari 14,03 s |

Telas que existem no hub (medidas em 18/11): login → menu → garagem → pré-corrida →
dinamômetro → loja & preparação → ranking → perfil → história → online/sala →
`#corrida` (HUD) → resultado.
`[FONTE: docs/BRIEF*.md, proto-2026/DIRECAO-V2.md]`

---

## 7. Onde dói hoje — o que o revisor tem de olhar primeiro

1. **Degrau no modelo de pneu.** `fisica.js:248-263` troca de fórmula de slip num degrau:
   no Ferrari o `Fx` cai **24,6%** em 1/60 s (7.395 → 5.578 N). Isso sabota qualquer
   medição fina de ET. `[FONTE: docs/ESTEIRA.md §15/12]`
2. **Inércias da ficha ignoradas.** `fisica.js:109-110` não lê `I_motor`/`I_roda` da ficha.
   Aplicar muda o ET em +0,081 / −0,017 / −0,170 / −0,364 s conforme o carro; o fator de
   massa por marcha medido é 1,127 / 1,346 / 1,469 / 1,682 na 1ª. `[FONTE: docs/ESTEIRA.md]`
3. **Fluxo do V3 incompleto** (comparação medida, linha por linha):
   ARCADE × CARREIRA não existem separados; rival escolhido pelo jogador não existe
   (hoje é automático por potência/kg); distância digitada não existe (201/402/804 fixos);
   `fun/wager/pink slip` não existem (prêmio automático); rank mostra mas não desbloqueia.
   `[FONTE: docs/15-FLUXO-V3-E-FILA.md §2]`
4. **Staging e foul não existem.** Sem árvore completa (pré-stage, stage, foul por sair
   antes do verde) a arrancada perde metade da graça e da medição.
   `[FONTE: docs/07-DIRETRIZ-PESQUISA-50-FRENTES.md frente 30]`
5. **Elenco raso.** 21 fichas, 2 jogáveis. A loja e a carreira precisam de escada de
   preço e velocidade, não de vitrine parada. `[MEDIDO em carros.json]`
6. **Dinheiro no jogo.** A economia de recompensa por anúncio precisa respeitar a política
   de anúncio (o AdSense proíbe incentivo a clique/visualização); a regra "assistir para
   ganhar crédito" do V3 tem de ser resolvida por rota que não viole a política, ou por
   outra fonte de renda. Decisão aberta para o dono.
   `[FONTE: docs/FLUXO-V3-GPT.md (pedido do dono) + registro da frota sobre AdSense]`
7. **Dois jogos no mesmo produto.** Achado de 18/11: hub fotorrealista × corrida low-poly
   com carro magenta. Precisa ser conferido no build de hoje antes de refazer em cima.
   `[FONTE: docs/ux/REVISAO-UX-11-TELAS-18-11.md]`
8. **Camadas de quatro meses.** 746 MB de deploy, arquivos `*.bak-*` e `_lab*` por todo
   lado. Refazer inteiro exige dizer o que é núcleo e o que é entulho.

---

## 8. Regras do dono que não se negociam

1. **Idioma e moeda:** pt-BR, R$. Interface sem emoji, sem texto de programador na tela.
2. **Marca ARRANCADA** (duas faixas saindo de uma linha de largada vermelha):
   tinta `#090B0F`, grafite `#171B22`, vermelho `#C91F2C` **só como evento** (largada,
   redline, perdeu — nunca preenchendo área grande), cinza aço `#BFC4CB`, papel `#F5F3EF`.
   Proporção 80% tinta/grafite · 14% cinza · 6% vermelho. Tipografia **Barlow Condensed**
   em caixa alta; números tabulares em tudo que corre. `[FONTE: docs/BRIEF*.md §4]`
3. **Proibido no visual:** roxo, neon, glow, cyberpunk genérico, cartão arredondado com
   sombra difusa e vidro fosco, texto dentro de imagem, foto de banco de imagens,
   marca de terceiro ("inspirado em" com logo alheio).
4. **Não é jogo de celular genérico:** sem paywall forçado, sem anúncio forçado, sem energia.
   `[FONTE: docs/FLUXO-V3-GPT.md (pedido do dono, letra e)]`
5. **Física não é servo.** O carro anda pelo motor (engine_sim), não por número cravado
   em script para "parecer" que anda.
6. **Número tem que ter procedência.** Separar sempre medido, estimado e hipótese;
   nunca inventar benchmark. `[FONTE: docs/07-DIRETRIZ-PESQUISA-50-FRENTES.md regra 8]`
7. **Marca real, ficha real.** Nome de carro é o nome real, com ficha publicada; licença de
   material de terceiro passa pelo jurídico do dono.
8. **Português do Brasil em tudo** — inclusive nos documentos entregues ao dono.

---

## 9. O que o dono está pedindo a você (revisor)

O dono vai pedir: **revisar e refazer inteiro.** Traduzido em entregáveis:

1. **Veredito sobre a tese:** a nostalgia do V3 + multiplayer 1×1 em 2026 é um produto
   viável de fazer sozinho no navegador? O que nela é forte e o que é miragem?
2. **Divisão do que fica e do que sai.** O repositório tem quatro meses de camadas; diga
   o que é núcleo (física, motor, multiplayer, catálogo, fluxo) e o que deve morrer
   (proto visual, labs, `*.bak`, segunda versão de tela).
3. **Ordem de reconstrução.** Qual é a mínima versão em que um estranho joga, entende o
   V3 e quer jogar de novo — e o que vem depois, em ordem, com critério de aceite medido.
4. **O que já está medido e não deve ser re-medido.** ET por carro, fator de massa por
   marcha, degrau de slip, multiplicador de TC, janela de pneu. Cite os números.
5. **Nada de teoria.** Responda em lista, em pt-BR, com número, arquivo:linha e critério
   de aceite. Sem introdução, sem elogio, sem resumo do que você leu.

---

## 10. Mapa do repositório

```
IDEIA-DO-JOGO.md      esta tese (leia primeiro)
README.md             mapa e avisos
codigo/               o jogo como roda hoje (js/html/css/json + pastas leves)
  jogo.html           entrada do DRAG RACER V4
  index.html          tela inicial mínima do site
  jogo.js             núcleo da corrida, câmbio, câmera, HUD
  fisica.js           modelo de pneu/força (o degrau está em 248-263)
  engine_sim.js       motor (wasm) — som e rotação
  pista.js            cenário/pista
  online.js           cliente do multiplayer (/rt)
  carros.json         21 fichas · motores.json 28 motores
  proto-2026/         protótipo visual (NÃO é o jogo no ar)
servidor/             servidor do multiplayer (node, ws, porta 8787, rota /rt)
docs/                 conhecimento do projeto (78 .md)
  15-FLUXO-V3-E-FILA.md          o V3, medido, e as lacunas do nosso
  00-REGRAS-DO-PROJETO.md
  07-DIRETRIZ-PESQUISA-50-FRENTES.md   as 50 frentes técnicas e o que já foi medido
  10-MODO-ESTORIA-E-CONTEXTOS.md  as 8 fases/contextos
  ESTEIRA.md           estado vivo da obra, por data
  ux/                  revisão de UX das 11 telas (18/11)
models/LEIA.md        índice dos 290 MB de modelos 3D (fora do repo)
```

---

## 11. O que NÃO está neste repositório

O repositório agora é o acervo inteiro do projeto, salvo binário pesado, segredo e dado de gente.
Tamanho final: 32 MB, 811 arquivos.

### 11.1 O que entrou (além do código do jogo, que já estava)

- `docs/acervo/` — 41 arquivos, 2,2 MB: `historico-do-dono.md` (544 KB, falas literais do dono em
  ordem cronológica sobre motor, giro, marcha, dinâmica e **sensação**), `laudos-medidos.md`
  (748 KB), `INDICE.md`, `lab-cru/` (a bancada que o dono validou ao vivo), `jogo-ao-vivo/`
  (`app.js` de 6.833 linhas, a integração engine_sim ↔ veículo) e os `motores/*.mr`.
- `codigo/medicoes/` — 133 arquivos: as ferramentas de medição e o log bruto delas — POV, câmera,
  FOV, inércia, peso/nitro, corte, som, boot e HUD. Ver `codigo/medicoes/LEIA.md`.
- `codigo/_lab/` — 44 arquivos (os 43 de código e dado da bancada + LEIA); `codigo/_lab-inercia/`
  — 12. É onde estão os ajustes de laboratório, hora a hora.
- `codigo/qa/` — 73 arquivos; `codigo/testes/` — 52 (inclui `ACHADOS.md`).
- `codigo/esim-fonte/` — 41 arquivos: `mudancas-nossas.patch` (35 arquivos, +3554/-151 contra a
  base `85f7c3b` do engine-sim de Ange Yaghi, licença MIT em `LICENSE`), os 35 arquivos tocados,
  `esim-ce-README.md` e `include/` + `src/` + `assets/` copiados.
- `docs/bench/` 23 (bancada de custo e força), `docs/portao/` 5 (JSON dos portões), `docs/ux/` 15
  (revisões e auditorias de tela), `docs/dispatch/` 10 (as ordens dadas a cada cargo),
  `docs/mesa/` 2 (`EQUIPE.md`), `docs/PROXIMO-DIA.md`.
- `codigo/arte/LEIA.md` — manifesto dos 165 arquivos / 89 MB de arte.
- `docs/ux/`, `docs/estado18/`, `docs/portao15/`: LEIA + `MANIFESTO-em-fora.md` com cada PNG e seu tamanho.

### 11.2 O que ficou fora, e por quê

- `models/` — 252 arquivos, 278 MB (GLB + texturas) em `/var/www/bancada/models/`. Aqui só `models/LEIA.md`.
- `arte/` — 165 arquivos, 89 MB em `/var/www/bancada/arte/`. Manifesto em `codigo/arte/LEIA.md`.
- `_lab/` — 745 arquivos / 45 MB no servidor: entram os 43 de código e dado; imagens, áudio e logs ficam.
- `_lab-inercia/` — 13 arquivos / 7 MB: entram 11.
- `_labtest/` — só 2 `*.bak-1718` (cópia antiga de carros): fora.
- Capturas de tela (PNG): `estado18` 28 (16,8 MB), `portao15` 23 (11,4 MB), `ux` 13 (10,1 MB),
  `testes` 39 (7,7 MB), `qa` 6 — todas com manifesto por nome e tamanho.
- `cam/` — página HLS da câmera da cozinha (projeto Rosie): arquivo privado da casa, fora de propósito.
- `logs/` — 242 MB de log operacional: fora.
- `wallets.json` do servidor (carteira de jogador) e segredos: fora sempre.
- Redigido antes do commit: 1 token do HuggingFace e 1 conta de serviço que estavam no acervo,
  e 5 telefones de lead em `docs/dispatch/ti-lead-98839.md`.
