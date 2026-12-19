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
| `servidor/` | servidor Node+ws do multiplayer (porta 8787, rota `/rt`, 430 linhas) |
| `docs/` | 78 folhas de conhecimento do projeto (física, fluxo V3, arte, UX, pesquisa, estado) |
| `models/LEIA.md` | índice dos 290 MB de modelos 3D, que **não** estão neste repositório |

## Rodar localmente

O jogo é estático: sirva `codigo/` por HTTP (ex.: `python3 -m http.server 8080` em `codigo/`)
e abra `/jogo.html`. O 3D e o som dependem de `models/` e dos `.wav` de `som/`; sem a pasta
`models/` (fora do repo), a corrida abre pelo `proto-2026/` e o resto depende de os arquivos
estarem no servidor. O multiplayer precisa de `servidor/server.js` rodando (`npm i`).

## Propriedade

Projeto privado do dono. Código, arte e texto não têm licença de uso público.
Marcas reais de veículos aparecem como ficha de referência.
