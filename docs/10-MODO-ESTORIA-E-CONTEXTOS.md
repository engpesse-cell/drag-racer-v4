# 10 — MODO ESTÓRIA, CONTEXTOS E PERFIS (ideia do dono, 16/11)

Registrado como especificação de design. A regra que ele deu: **o jogo não é só 402 m**
— cada contexto tem distância, superfície, exigência de carro, elenco de pilotos e
economia própria, numa progressão de "fase" com chefe no fim.

## Estrutura de uma fase (contexto)

Cada contexto (cidade/região) tem, nesta ordem:

1. **Superfície e distância próprias** — asfalto, concreto, terra, areia, piso molhado.
2. **Exigência mínima de carro** — tração, altura, pneu, potência. Ex.: areia exige
   4x4/AWD; tração dianteira ou traseira não rende.
3. **Elenco de pilotos** — do mais fraco ao melhor da fase, cada um com carro e
   personalidade caricata reconhecível.
4. **Economia local** — prêmio e **custo de entrada** crescem juntos; nas fases altas
   o evento é profissional: ganha muito, arrisca muito.
5. **Chefe da fase** — o melhor carro da região, aposta alta, desbloqueia o próximo.

## Contextos propostos

| Fase | Contexto | Superfície | Distância típica | Exigência | Elenco / chefe |
|---|---|---|---|---|---|
| 1 | **Brooklyn (NY)** | asfalto urbano, frio | 201 m | RWD leve | molecada de rua, tuner de esquina → chefe: dono de oficina local |
| 2 | **Copacabana / RJ** | asfalto litorâneo, calor | 402 m | RWD/AWD | corredor de orla, motoboy, playboy de SUV → chefe: o "rei da orla" |
| 3 | **Golden Gate (SF)** | concreto + névoa (baixa aderência) | 402 m | qualquer, pneu bom | engenheiro de startup, veterano de 70 anos → chefe: ex-piloto profissional |
| 4 | **Rota 66** | asfalto rachado, pó | 804 m (meia milha) | motor grande, RWD | **redneck dono de lojinha de beira de estrada, Mustang velho e absurdamente potente**, caminhoneiro → chefe: o barão do posto |
| 5 | **Tóquio (C1 / estacionamento)** | asfalto liso, noite | 201–402 m | leve e ágil, AWD | time de tuning, entregador de ramen, wangan racer → chefe: o "fantasma da C1" |
| 6 | **Dubai** | asfalto quente, pista de aeroporto | 804 m | hipercarro, AWD | príncipe, importador, instrutor de supercarro → chefe: colecionador |
| 7 | **Saara (areia)** | areia fofa, inclinação | 402 m em duna | **só 4x4/AWD**, pneu off-road, altura | nômade, guia de rally, piloto de Dakar → chefe: campeão do deserto |
| 8 | **Evento profissional** | pista preparada | 402 / 804 m | qualquer topo de linha | campeonato: ganha muito, **custa caro correr** |

## O que isso exige da física (não é enfeite)

- **Superfície com μ próprio:** asfalto 1,0 · concreto 0,85 · asfalto molhado 0,6 ·
  terra 0,55 · areia 0,35 (números a calibrar no laboratório, não a chutar).
- **Perda por patinagem** proporcional ao slip — em areia o pneu cava e a aceleração
  cai; é isso que faz "tração dianteira não ir bem" virar verdade medida.
- **Gate por tração e pneu:** o jogo recusa a entrada com mensagem clara
  ("este piso exige 4x4"), não deixa o jogador perder por 5 s de desvantagem invisível.
- **Altura e inclinação** para areia/duna: nem todo carro passa.
- **Distâncias** 201 / 402 / 804 m por contexto, com recorde separado por contexto.

## O que isso exige dos sistemas

- **Modelo de dados de fase:** `{ id, cidade, superficie, distancia, requisito,
  pilotos[], premio, custoEntrada, chefeId, desbloqueia }`.
- **Progressão:** vencer o chefe desbloqueia a fase seguinte; perder não trava, mas
  custa a entrada (é o risco que o dono pediu).
- **Elenco por fase:** 4 a 6 pilotos + chefe, cada um com carro, personalidade e
  dificuldade crescente — é a mesma biblioteca de personagens da Onda 2/3.
- **Economia:** prêmio e custo de entrada sobem juntos; nas fases profissionais o
  custo é real (correr mal custa dinheiro).

## Próximo passo

O laboratório de física (100 mil arrancadas) roda com **μ por superfície** para achar
o ponto em que cada tração deixa de render — é o número que define os requisitos de
cada fase, em vez de "achismo".
