# 29 — MOTOR COM DADOS PRÓPRIOS + ESCADA DE STAGE

Ordem do dono (21/11/2026): *"o motor tem que ter seus próprios dados separados, porque o jogador
também pode fazer upgrade de motor, tipo um stage 4"*.

## O que já existe (medido em 21/11, build `/var/www/bancada`)

| peça | o que é | número |
|---|---|---|
| `motores.json` | REGISTRO DE MOTORES: cada motor com os 3 pilares (bore/stroke/rod), `curva`, `corte`, `idle`, `massa`, `mr` (som), `node` (3D), `preco`, `nivel`, `deFabrica` | **28 motores**, 18.651 B |
| `pecas/gera-motores.py` → `pecas/motores.js` | gera o global `MOTORES` + `motorPorId()` + `motoresDoCarro()` | 11.484 B |
| `pecas/catalogos.js` | slot `motor` montado a partir de `MOTORES` — qualquer motor em qualquer carro | **4 itens sem registro / 32 com registro** |
| `pecas/index.js` | `instalar(carro,'motor',id)` aplica `curva`, `corte`, `idle`, 3 pilares, `mr`, `node`; usado desconta 25% do torque | ok |
| `jogo.js:69` | `pecas: { carroId: { slot: {id, condicao} } }` + painel PREPARAÇÃO (`jogo.js:552`) | ok |
| `carros/<id>.js` | ficha por carro (10 arquivos + index) | ver gap 2 |

Prova do número (Node, sem navegador):

```
motor slot SEM registro: 4
motor slot COM registro: 32
motores no registro: 28
```

## Gaps — cada um com critério de aceite

**G1 — o registro não é carregado no jogo.** Nenhum script da página carrega `pecas/motores.js`;
`window.MOTORES` é `undefined` no build no ar. Resultado: o slot `motor` entrega **4** itens
(2 de fábrica + 2 combos de comando/cabeçote escritos à mão) em vez de **32**.
→ Aceite: `__jogo.pecas()` mostra o slot `motor` com **32** itens em produção; 0 erro no console.

**G2 — duas fontes de verdade.** 8 de 10 fichas ainda têm `curva`, `corte` e `idle` próprios:
`corsa16, 2jz, audi, bmw, ej22b, ej25, hayabusa, ls`. Só `ferrari` e `corvette` já apontam peça
(`pecas.motor`). Nenhuma ficha tem campo `motor: '<id>'`; o vínculo hoje é invertido (`motor.deFabrica`).
→ Aceite: `motor: '<id>'` obrigatório em toda ficha; `curva/corte/idle` saem da ficha e vêm de
`motorPorId()`; **0 fichas com `curva:` próprio**; ET de fábrica inalterado (±0,02 s) nos 10 carros.

**G3 — "stage" hoje não é escada.** O stage do jogo é *trocar o motor inteiro* (motor de Ferrari num
Corsa) + 2 variantes manuais (`ls7_cam`, `ls7_cam_cab`). Não existe degrau progressivo 1→4 com dados
próprios.
→ Aceite: cada motor do registro ganha `stages: [{n:1..4, nome, pecas, curva, corte, massa, preco}]`;
`instalar` aplica o degrau por cima da fábrica; stage 1 = curva de fábrica; ganho monotônico
(cv e Nm crescendo, ET caindo) — re-medido na bancada.

**G4 — a tela de PREPARAÇÃO não vende motor como item de verdade.** Hoje é uma lista de botões
sem cv/Nm/corte/nível.
→ Aceite: motor listado com nome + cilindros + **cv/Nm/corte/preço/nível**, 1 clique instala; 32 itens.

**G5 — trocar motor tem que trocar som e 3D.** `mr` e `node` já estão no registro, mas não há prova
de que a troca propaga.
→ Aceite: instalar `m_merlin` num Corsa troca o `.mr` usado pelo motor_worker e o 3D não quebra
(0 erro de console, `Som` tocando).

**G6 (higiene)** — `ls7_cam` tem campo morto `efecto: 0` (typo espanhol) em `pecas/catalogos.js:31`.

## Regra derivada

Motor é **item com dado próprio**, não propriedade do carro. A ficha do carro descreve **massa,
tração, câmbio, pneus, aero e geometria**; curva, corte, idle, cilindrada e som vêm do motor.
Quem troca de motor troca o comportamento do carro inteiro — é isso que faz o stage existir.
