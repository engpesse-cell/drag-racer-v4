# ARRANCADA — DRAG RACER V4

Arrancada 3D no navegador, em português do Brasil, inspirada no loop do Drag Racer V3
(AddictingGames, 2010) com o que 2026 permite: WebGL em tempo real, som do motor
sintetizado ao vivo e duelo online 1×1.

**Leia `IDEIA-DO-JOGO.md` antes de qualquer outra coisa.** É a tese do dono, onde o jogo
quer chegar, o que já existe medido e o que está pedindo a você.

## Estado em 19/12/2026

- Jogo no ar: <https://bancada.listerfy.com.br/jogo.html> (HTTP 200)
- Tela inicial do site: <https://bancada.listerfy.com.br/>
- Pasta de produção no servidor: `/var/www/bancada/` (746 MB)
- `enginesoundsimulator.com` hoje serve **outro** produto (simulador de som de motor).
  O jogo **não** está nesse domínio.

## Mapa

| pasta | o que é |
|---|---|
| `IDEIA-DO-JOGO.md` | tese, alvo, estado medido, regras do dono, o que se pede ao revisor |
| `codigo/` | o jogo como roda hoje: `jogo.html`, `jogo.js`, `fisica.js`, `engine_sim.js`, `pista.js`, `online.js`, `carros.json` (21), `motores.json` (28), pastas `carros/ som/ engines/ pecas/ fonts/ mini/ loja/ lobby/ rota66/ rota-real/ env/ img/ js/`, e `proto-2026/` (protótipo visual, não é o jogo no ar) |
| `docs/acervo/` | **as falas do dono** (`historico-do-dono.md`, 544 KB, o que explica a sensação de velocidade), `laudos-medidos.md` (748 KB), `lab-cru/` e `jogo-ao-vivo/` |
| `codigo/medicoes/` | as ferramentas e os logs que mediram POV, câmera, inércia, peso/nitro, som, boot e HUD |
| `codigo/_lab/`, `codigo/_lab-inercia/` | as bancadas onde cada ajuste de física e som foi medido antes de entrar no jogo |
| `codigo/esim-fonte/` | o fonte do simulador de motor: nossas mudanças (`mudancas-nossas.patch`, +3554/-151) sobre o engine-sim (MIT) |
| `codigo/qa/`, `codigo/testes/` | as auditorias e as provas automáticas do jogo (`ACHADOS.md`) |
| `codigo/arte/LEIA.md` | manifesto dos 165 arquivos / 89 MB de arte, que ficam no servidor |
| `servidor/` | servidor Node+ws do multiplayer (porta 8787, rota `/rt`, 430 linhas) |
| `docs/` | 78 folhas de conhecimento do projeto (física, fluxo V3, arte, UX, pesquisa, estado) + `bench/`, `portao/`, `ux/`, `dispatch/`, `mesa/` |
| `models/LEIA.md` | índice dos 290 MB de modelos 3D, que **não** estão neste repositório |
| `acervo/` | espelho de tudo que é texto fora do jogo (testes, labs, logs de telemetria, scripts, QA) e `acervo/FORA-DO-REPO.txt` com os 3.220 binários que ficaram fora |
| `ACERVO.md` | o que está aqui, o que ficou fora, quanto pesa e por quê |

## Rodar localmente

O jogo é estático: sirva `codigo/` por HTTP (ex.: `python3 -m http.server 8080` em `codigo/`)
e abra `/jogo.html`. O 3D e o som dependem de `models/` e dos `.wav` de `som/`; sem a pasta
`models/` (fora do repo), a corrida abre pelo `proto-2026/` e o resto depende de os arquivos
estarem no servidor. O multiplayer precisa de `servidor/server.js` rodando (`npm i`).

## Propriedade

Projeto privado do dono. Código, arte e texto não têm licença de uso público.
Marcas reais de veículos aparecem como ficha de referência.
