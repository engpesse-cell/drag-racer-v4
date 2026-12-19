# 22 — AS 3 FRENTES: CARROCERIA / ARO / PNEU (medido, 21/11/26)

Ordem do dono (#versao-motos, 21/11/26): *"fazer na placa local em 3 frentes de trabalho separadas,
pneu vai ser item compravel vai desgastar, upgrade, pneu que dura mais, pneu que derrapa menos, etc,
roda separada, e carroceria separada... posso ter uma Ferrari e comprar as rodas de uma Porsche pra
ela, ou de uma outra Ferrari etc, ou uma de aluminio forjado"*.

Status: **implementado e medido** (bancada node, sem navegador).

## 1. Regra central: dado manda, malha obedece

A placa (imagem→3D) erra medida: Hunyuan3D-2.1 na Corvette deu **17,9 s, 306.104 faces, largura
+55% (2,99 m para 1,93 m) e roda fundida na lataria**. Isso nao invalida a placa — invalida usar a
placa como **fonte de medida**.

Entao cada peca tem dois lados:
- **malha** = visual, pode vir da placa;
- **ficha** = furo (PCD), cubo, ET, aro, largura, massa, composto, mu, vida — vem do catalogo com fonte.

A malha e escalada pela ficha. O jogo nunca le tamanho da malha. Assim a peca gerada pode ter erro
de 20% e o carro continua certo.

## 2. As 3 frentes

| frente | o que e | de onde vem | o que a fisica le |
|---|---|---|---|
| carroceria | malha SEM rodas, com ancoras de suspensao | placa (3D gerado) + retopo | massa, entre-eixos, dist_peso, area |
| aro | peca com furo, cubo, ET, largura, material, massa | catalogo (dado de fabrica) + malha da placa | massa (delta), ET/folga → raspa ou nao |
| pneu | peca com medida, composto, mu, vida em km | **codigo** (toro exato) — nao precisa placa | `mu`, raio efetivo, desgaste |

**Pneu nao se gera na placa.** Um pneu e solido de revolucao: `rodas.js` ja desenha com a medida
exata (raio, largura, ombro) para qualquer combinacao. Gerar pneu na placa custaria GPU e ainda
exigiria reescala por medida. Custo do pneu em codigo: **zero**.

## 3. Ficheiro e API

- `pecas/rodas-catalogo.js` — AROS, PNEUS, CARROS (ficha de furacao), `medidas()`, `cabeNoAro()`,
  `cabeNoCarro()`, `numeros()`, `desgasta()`, `custoPorKm()`. UMD (serve tag `<script>` e `import`).
- `pecas/montagem.js` — **unico lugar que junta peca no carro**: `confere()`, `monta()`,
  `trocaPneu()`, `trocaAro()`, `rodaKm()`, `previsao()`.
- `pecas/teste_rodas.js` — bancada node (fisica real, 0-100/402 m).
- `pecas/teste_montagem.mjs` — prova ponta a ponta (montar, trocar, gastar, prever).

Estados de montagem: **OK** entra limpo · **AV** entra mas raspa · **NA** nao entra (furo/cubo).

## 4. Furacao real (fonte: bolt-pattern.com + wheel-size.com)

| carro | furo | cubo | ET diant / tras |
|---|---|---|---|
| Ferrari 458 (F136) | 5x114,3 | 67,1 | 46 / 58 |
| Corvette C5 (LS1) | 5x120,65 | 70,3 | 56 / 56 |
| BMW E36 | 5x120 | 72,6 | 41 / 41 |
| Subaru GC8 | 5x100 | 56,1 | 55 / 53 |
| Audi Ur-Quattro | 5x112 | 57,1 | 25 / 25 |

Medido: **nenhum aro de fabrica entra em carro de outra marca** — o furo barra antes de qualquer
outra coisa. Porsche 991 (5x130) na Ferrari (5x114,3) exige **adaptador de furo**; com 22 mm o ET
cai de 57 para 35 e a roda fica **23 mm para fora** (raspa no para-lama). Ou seja: o sonho do dono
e possivel, mas e uma escolha com consequencia — que e exatamente o que da jogo.

## 5. Pneu: o unico item que mexe no cronometro (Ferrari 458, eixo tras, fisica real)

| pneu | UTQG | mu | vida | custo/km | 0-100 | 0-100 a 60% |
|---|---|---|---|---|---|---|
| Rua economico | 520 | 0,92 | 55.000 km | 0,035 | **8,00 s** | 8,95 s |
| Esportivo de rua | 220 | 1,15 | 24.000 km | 0,217 | 6,97 s | 7,85 s |
| Semi slick (Cup 2) | 180 | 1,45 | 11.000 km | 0,891 | 5,87 s | 6,68 s |
| Pista (R888R) | 100 | 1,62 | 6.500 km | 1,908 | 5,26 s | 6,13 s |
| Slick | — | 2,05 | 3.000 km | 5,30 | **4,06 s** | 4,65 s |

- **3,94 s** entre o pneu que dura e o que gruda. O pneu e o item.
- Desgaste custa tempo de verdade: a 60% de vida o economico perde **0,95 s**, o slick **0,59 s**.
- Custo por km varia **151x** (0,035 → 5,30). O trade-off "dura mais x derrapa menos" e real, nao rotulo.

## 6. Aro: NAO mexe no 0-100 — e por isso a loja nao pode vender aro por cronometro

| aro (10,5Jx20) | massa montada | delta vs fabrica | 0-100 |
|---|---|---|---|
| Ferrari de fabrica | 21,4 kg | -1,8 kg | 5,87 s |
| Forjado monobloco | 20,8 kg | -4,4 kg | 5,87 s |
| Fundido repintado | 22,9 kg | +4,0 kg | 5,87 s |
| Magnesio forjado | 20,1 kg | -7,0 kg | 5,87 s |

7 kg de diferenca na roda **nao movem 0,01 s** na arrancada. O valor de roda forjada e **massa nao
suspensa** (suspensao, frenagem, absorcao) e visual — este nucleo de arrancada nao sente suspensao.
Consequencia de desenho: aro vale por **estetica + encaixe + colecao**, nao por tempo. Se o jogo
prometer tempo por aro, esta mentindo.

Cuidado de fisica: neste nucleo `I_roda` funciona como **anti-patinagem** (I=1 → 7,86 s; I=20 →
5,81 s). Alimentar massa de roda ali **inverte** a fisica. Por isso a massa da roda entra por
`massa` (delta real contra o jogo de fabrica) e `I_roda` fica intacto.

## 7. Conta da placa (o que custa gerar as pecas)

Tarifa reportada A5000: **US$ 0,16/h**. Medido: mesh ~25 s por peca.
- 29 pecas (12 aros + 12 pneus-que-nao-precisa + 5 carrocerias) ≈ **12 min ≈ US$ 0,032**
- por peca ≈ **US$ 0,0011**
- Tripo: 135 creditos ≈ **US$ 1,35** por moto com pecas → **42x mais caro**

Ou seja: gerar na placa local e o caminho certo por dinheiro. E a placa pode errar medida porque a
ficha manda.

## 8. Correcao de conta registrada (para nao repetir)

A massa da ficha **ja inclui as rodas de fabrica**. Somar o delta inteiro inflava o carro
(Ferrari 1.485 → 1.502,6 kg). Agora `deltaMassaKg` e contra o jogo de fabrica do proprio carro:
Ferrari de fabrica = **0 kg de delta**, 87,6 kg de rodas, `I_roda` 2,6 exato.

## 9. Falta (proxima frente)

1. Loja/oficina lendo `previsao()` e `trocaAro/trocaPneu` na tela.
2. Malhas geradas na placa (aros) + escala pela ficha.
3. Massa nao suspensa no nucleo (para o aro ter valor de dirigibilidade).
4. Desgaste por km rodado no multiplayer/ranking (anti-trapaca por re-simulacao).
