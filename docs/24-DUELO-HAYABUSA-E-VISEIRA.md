# 24 — DUELO NA HAYABUSA (2 jogadores) + o paredão preto da viseira

**Data:** 21/11/2026 · **Frente:** jogar com o Renato · **Custo:** US$ 0,03 (um pod ligado por 2 min, terminado)

## 1. O que estava quebrado e como foi provado

### Paredão preto na tela (defeito que estragava o jogo)
Relato: no modo moto, um retângulo preto enorme cobria o alto da tela à direita — sumia quando a
moto andava, voltava com a moto parada.

Medido por **raio na cena** (`probe_raio.py`, raycast do centro da área preta):
- hit a **0,12 m** da câmera, `SphereGeometry`, cor `0a1018`, `side: DoubleSide`.
- É a **viseira do capacete**: raio 0,118 m, posicionada em (0,10 / 1,30 / 0) — e a câmera em 1ª
  pessoa fica **exatamente nesse ponto**. Com `DoubleSide`, o lado de dentro da viseira é desenhado
  → parede preta em volta da câmera.

**Correção** (`moto.js`, viseira → `FrontSide`): de dentro a viseira não aparece; de fora continua
igual. Versionado `moto.js?v=5`. Prova: 3 prints no lado do rival, 2,5 s de intervalo → céu limpo.

### Duas abas não se achavam
Sintoma: `id=null` e lista de pilotos vazia no 2º navegador.
Causa: **sessão fantasma** do mesmo nick presa no servidor (o nick fica reservado e o novo entra em
"outra janela"). Correção: reiniciar o `server.js`; o log agora vai para
`/root/bancada-online/server.log` (`[presenca] N cliente(s)` prova quem está dentro).

## 2. Prova do duelo ponta a ponta (feita, não prometida)

`teste_duelo_2.js` (dois clientes WS) — **local e público** (`wss://bancada.listerfy.com.br/rt`):
- os dois na mesma sala (`sala r6`), `rival` chegando nos dois sentidos;
- `race_result` nos dois lados, vencedor = quem chegou antes.

`teste_e2e_duelo.py` (dois **navegadores** de verdade, via Playwright):
| medida | valor |
|---|---|
| Cleiton acelerando | **197 km/h**, dist 213 m |
| o que o Renato vê | rival a **213 m**, painel ONLINE com o nome |
| sala comum | **sim** (convite → aceite → largada) |

Conclusão: **o duelo funciona** — servidor, navegador e caminho público.

## 3. Como jogar (o que mandar para o Renato)

1. Abrir **https://bancada.listerfy.com.br/antigo.html**
2. Botão **MODO MOTO**.
3. Escrever o nome no campo do painel ONLINE → **ENTRAR ONLINE**.
4. Clicar no nome do outro piloto → **CONVIDAR**; do outro lado aparece **ACEITAR**.
5. Contagem e largada; o rival aparece na pista e no GAP.

## 4. Verificador aplicado à malha que o JOGO usa (fecha a frente do Corvette)

`/models/ls/scene.gltf` (o Corvette C5 que está na pista), mesma foto 3/4, mesma ficha:

| malha | nota | comprimento medido | largura | altura |
|---|---|---|---|---|
| GLB do acervo (`corvette_c5_z06`) | **60,8** | 4,55 m (−0,3%) | 2,04 m (+9,4%) | 1,11 m (−8,2%) |
| **malha do jogo** (`models/ls`) | **36,7** | **22,25 m** (escala nativa) | 10,19 m | 5,89 m |

A malha do jogo **não está em metros** (22,25 m de comprimento nativo = 4,88× a ficha). Escalando
uniforme pelo comprimento (o que o jogo já faz) a altura cai exata (1,207 × 1,21) e a largura fica
**+12%**; não é o comprimento que erra, é a **proporção largura/comprimento** (2,18 contra 2,44).
Fechar a Corvette = trocar a malha pela do acervo **ou** corrigir o eixo X em 0,894.

## 5. Arquivos
- `moto.js` (viseira FrontSide), `moto-v4.js` (fantasma escondido a <5 m), `antigo.html?v=5`/`v=13`.
- `/root/bancada-online/server.js` + `server.log`, `teste_duelo_2.js`, `teste_e2e_duelo.py`,
  `repro_preto.py`, `probe_raio.py`, `probe_toggle.py`.
- `/root/verifica3d/out/Corvette_C5_JOGO/relatorio.json` (nota 36,7).
