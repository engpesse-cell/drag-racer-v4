# SISTEMAS — identidade do carro, carteira e save

Dono deste contrato: **Designer de Sistemas**. Arquivos: `carros.json` + a lógica de
sistema em `jogo.js` (save, carteira, preço, prêmio, garagem).

## Quem é quem (fonte única)

| Dado | Mora em | Dono |
|---|---|---|
| Curva medida (torque x rpm), cilindros | `curvas.json` | Eng. de Física |
| Arquivo `.mr` / nó do som, nome do motor | `engines.json` | Eng. de Física |
| **Peso, corte, marchas, carroceria, cor, preço, desbloqueio** | `carros.json` | **Sistemas** |

`carros.json` é a identidade: **carro X = linha X**. Nenhum carro herda dado de outro.
O catálogo da garagem nasce de `carros.json` (ordem = `ordem`), não de `engines.json`.

## Estrutura de um carro

```json
{
  "id": "ej22b", "nome": "Impreza 22B STi", "motor": "ej25",
  "kg": 1270, "corte": 6500,
  "marchas": [3.1, 2.0, 1.45, 1.13, 0.9],
  "carroceria": { "arquivo": "/models/impreza/scene.gltf", "comprimento": 4.4,
                  "cor": "", "chip": "1a3b8f", "rotulo": "Impreza 22B 3D (modelo proprio)" },
  "preco": 24000, "ordem": 8, "ficha": "o topo da garagem · 5 marchas fechadas"
}
```

- `arquivo`: nome do kit (`sedan-sports`) → `/models/<nome>.glb`; com `/` na frente é
  caminho completo (`/models/impreza/scene.gltf`).
- `cor`: hex com `#` implícito — **tinge a carroceria**. Vazio = modelo com pintura própria
  (GLTF real), não tinge.
- `chip`: cor mostrada na plaquinha da garagem quando `cor` é vazio.
- `comprimento`: metros. O kit normaliza o carro por esse número (kart 2,4 m / Opala 4,85 m).
- `rotulo`: o que a garagem ESCREVE sobre a carroceria. **Nunca mentir aqui** — é por isso
  que o kart diz "chassi pequeno do kit" e o 22B diz "Impreza 22B 3D (modelo proprio)".

## Caixa (marchas) — como é aplicada

A física escolhe a caixa pela faixa de giro (4/5/6 marchas iguais para todo motor da mesma
faixa). O jogo aplica por cima a caixa do carro (`aplicaCaixa`, em `jogo.js`):

1. `cfg.marchas` = relações do carro;
2. `cfg.final` = final da física × (1ª da física / 1ª do carro) — mantém a relação total da
   1ª marcha, então a **largada continua aderente** (nada de queimar pneu de graça);
3. `cfg.trocaEm` recalculado pela mesma regra da física (a marcha seguinte tem de render
   mais torque na roda).

MEDIDO (`bancada/sist_caixas.js`): a caixa própria muda o ET402 em menos de 0,1 s. O que
muda de verdade é o escalonamento e o ponto de troca — identidade, não milagre.

## Tinta (o bug do "carro verde")

O kit Kenney usa **um único material `colormap` para as 5 malhas** (carroceria + 4 rodas).
`material.color` multiplicado pela célula verde da colormap quase não muda o tom → todo
carro saía verde, e pintar a carroceria pintava as rodas junto.

Correção: a carroceria recebe **material próprio** (clone) com uma cópia da colormap onde
**só a célula verde** (a da carroceria) é remapeada para a cor do carro, somando a diferença
de cada pixel (preserva o degradê). Roda, vidro e farol ficam intactos.

## Carteira e progressão

- Prêmio = `(vitoria|derrota) × fator(carro) + bônus de margem`, com
  `fator = 1 + 2 × preco/precoMax`. Quem tem carro caro ganha mais por corrida — a garagem
  inteira não vira grind.
- Distâncias pagam diferente (201 m / 402 m / 804 m) — e pagam **por segundo jogado**, não por
  distância nominal: 201 m = 15 s, 402 m = 20 s, 804 m = 30 s de corrida. Vitória rende
  43,3 / 50 / 60 Cr/s; derrota 8,7 / 10 / 10,7 Cr/s. A longa paga no máximo 1,2x a curta —
  acima disso uma distância vira a única escolha racional e as outras duas viram enfeite.
  MEDIDO 16/11: antes (500/1000/2000) a 804 m destravava a garagem em **68 min** e a 201 m em
  **133 min** (1,97x) — quem corria 804 chegava mais rápido que os 89 min prometidos.
  Depois (650/1000/1800): 201 = 102 min, 402 = 89 min, 804 = 75 min (1,36x).
- Paga **uma vez por corrida**, só quando o resultado é final (rival cruzou ou o tempo dele
  foi medido por extrapolação).
- `bancada/sist_progressao.js` mede corridas e minutos para destravar cada carro.
- `bancada/sist_sweep_preco.js [dist]` varre a escala de preço e mostra o tempo até
  destravar a garagem inteira — é assim que se escolhe preço, não no chute.
  MEDIDO 16/11 (402 m, 70% de vitória): x1 = 16 min (grind zero) · **x6 = 89 min (adotado)** ·
  x8 = 119 min · x12 = 178 min. Os preços em `carros.json` já estão em x6; o fator do prêmio
  é invariante à escala (1 + 2·preço/preçoMax), então dobrar preço dobra tempo, nada mais muda.

## Portão: `bancada/sist_regressao_progressao.js`

Teste que **falha** (exit 1) se a garagem inteira abrir em menos de 60 min de jogo, se o
baseline de 402 m sair da faixa 60–120 min, se as distâncias abrirem com espalhamento maior
que 1,50x entre a mais rápida e a mais lenta, ou se um carro mais avançado custar menos que o
anterior. Ele **não** recalcula o prêmio por conta própria: extrai `premioCorrida()` do
`jogo.js` e roda com os dados reais de `carros.json` — mudou a regra no jogo, o teste mede a
regra nova.

- `node bancada/sist_regressao_progressao.js` → 0 = passou, 1 = regressão, 2 = não deu para medir.
- Tempo por corrida do teste: 402 m = 20 s = ET402 **medido** (`node teste_fisica.js`: 14,6 s
  na Hayabusa a 22,0 s no Kart, média 17,3 s) + 2,7 s de árvore/clique. 201 m = 15 s e
  804 m = 30 s seguem a mesma proporção (3 s de árvore + ET).
- Prova do guarda (16/11): `carros.json` com preço/4 = 22 min → exit 1; `jogo.js` com fator de
  prêmio x8 = 39 min → exit 1; `carros.json` real = 88,7 min → exit 0.
- Re-prova completa (16/11, 06:45) nos quatro portões juntos: `sist_rodar_portoes.sh` = exit 0.
  Guardas provados de novo em clone, sem tocar nos arquivos reais:
  preço/4 → **22,3 min**, exit 1 · fator do prêmio x8 → **38,7 min**, exit 1 ·
  804 m pagando 22% mais → **62 min a 804 contra 102 min a 201 (1,65x)**, exit 1.
- Sensibilidade à vitória (402 m, mede com `SIST_TAXA=0.40 … 0.90`): 40% = **130 min** (exit 1,
  acima do teto de 120) · 50% = 113 min · 60% = 99 min · **70% = 89 min (padrão)** · 80% = 80 min ·
  90% = 73 min. Ou seja: a promessa de 89 min vale para quem vence 50% ou mais; abaixo de ~45%
  o grind passa do teto — é o piso do jogador fraco, não regressão.
- Paridade com o que está no ar (16/11): `/_arrancada/carros.json` e `/_arrancada/jogo.js`
  baixados por HTTP 200 e `diff` **idêntico** ao local — a economia x6 medida é a que o jogador
  recebe, não só a do disco.

## Portão: `bancada/sist_regressao_save.js`

Roda as regras do save **extraídas do `jogo.js`** (`carregaSave` + `gravaSave`) contra um
localStorage falso: save vazio, lixo/JSON quebrado/save de outra versão, carro salvo que não
foi comprado, números negativos, carros de preço 0 e ida-e-volta grava→lê. `node
bancada/sist_regressao_save.js` → 0 = contrato respeitado, 1 = regressão.
Prova do guarda (16/11): com a linha que descarta carro não comprado removida do `jogo.js`,
o teste sai 1 ("manteve carro não comprado").

## Portão: `bancada/sist_regressao_pagamento.js`

Extrai `fecharCorrida()` + `premioCorrida()` do `jogo.js` e prova: resultado nulo não paga,
carro fora do catálogo não paga, **paga uma vez por corrida** (segunda chamada não duplica
carteira nem corridas), derrota paga menos que vitória e sem bônus de margem, margem satura
em 1,0 s, recorde só melhora e é por `carro|distância`.
Prova do guarda (16/11): guarda `pagoNestaCorrida !== null` removida → exit 1
("pagou de novo: 3240 depois de 1080"); teto da margem removido → exit 1 (4960 contra 1400).

## Rodar os três de uma vez

`bash bancada/sist_rodar_portoes.sh` → exit 0 só se os quatro portões passarem.

## Portão: `bancada/sist_regressao_catalogo.js`

O jogo **descarta em silêncio** o carro cujo motor não tem curva em `curvas.json`
(`if (!c || !c.curva...) return;` em `jogo.js`) — defeito que ninguém vê: só falta um carro na
garagem. Este portão falha se algum carro ficar órfão de curva/`engines.json`, id ou ordem
repetidos, ordem com buraco, campo obrigatório torto (kg, corte, preço, carroceria),
marchas não-decrescentes, preço fora de múltiplo de 100, ou se a conta "carros que a garagem
monta" ficar menor que o número de carros do arquivo.
Prova do guarda (16/11): clone com `motor: "ej25x"` e 3ª marcha maior que a 2ª → exit 1
("a garagem monta 7 de 8 carros").

## Save (localStorage `arrancada.save.v2`)

```json
{ "v":2, "cr":0, "carro":"kohler", "tem":["kohler"], "vitorias":0,
  "corridas":0, "recorde":{"kohler|402":21.98}, "ts":0 }
```

- Gravado ao comprar, ao receber prêmio, ao escolher carro e ao trocar a distância.
- Lido no boot, com saneamento: carro salvo que não está em `tem` é descartado; carros de
  preço 0 entram sempre em `tem`.
- Chave versionada: formato novo = chave nova. Save antigo é ignorado, nunca lido torto.
- `window.__jogo.sistemas()` devolve o save **lido do localStorage** (prova, não promessa).
- `window.__jogo.resetaSave()` zera (recarrega a página).

## Regra para os outros cargos

Se precisar de carro novo, peça uma **linha em `carros.json`** — não crie mapa paralelo em
`jogo.js`, `pista.js` ou `hud.js`. Mapa paralelo é como o ej25 e o 22B acabaram idênticos.
