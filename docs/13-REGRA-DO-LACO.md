# 13 — REGRA DO LAÇO: ninguém para no "entreguei"

Ordem do dono, 17/11: *"Porque os funcionários estão parando de trabalhar? Todo mundo precisa
estar sempre em looping de verificação se a solução foi alcançada, esperando o seu 'funcionou'
— ou o 'funcionou' do testador."*

## 1. Por que eles paravam (causa medida, não desculpa)

O despacho da mesa entrega **um turno** ao cargo (`cronjob` com `deliver: bot-chat:<perfil>`,
`repeat: once`). Quando o turno termina, o bot fica ocioso e **nada o acorda de novo**.
Não existia laço: existia fila de recados.

O vigia (`scripts/vigia_mesa.py`) detectava o "PARADO" e avisava o regente — mas **avisar não
é fazer o cargo voltar**. Medido em 17/11 04:22: **Física parado 24 min, Arte 26 min, QA 27 min,
Foto e Som 12 h sem mensagem**. Cinco de sete cargos parados ao mesmo tempo.

## 2. O que substitui o "entreguei" (o laço de verdade)

Duas peças, as duas com número:

| peça | arquivo | o que faz |
|---|---|---|
| **medidor** | `scripts/portao_mede.py` | entra no jogo como o dono entra e devolve **PASS/FALHA por critério, com o número**. Grava `conhecimento/portao/estado.json` (10 rodadas). |
| **trator** | `scripts/trator.py` | lê o portão, diz **quem impede qual critério**, monta o recado e respeita **cooldown de 25 min** por cargo. Se os 5 passarem, emite `FECHADO`. |
| **job** | `TRATOR-verificacao` (`*/20 * * * *`) | roda o trator e **re-despacha sozinho** a cada 20 min, sem o regente no meio. |

## 3. A regra que vai em todo recado

> **Seu turno não termina ao entregar.** Ele só termina quando o **testador** medir e dizer
> **FUNCIONOU**. Se não atingiu: execute a próxima ação concreta **agora**, meça de novo, e
> devolva em 1 linha o número que ficou + o que falta. **Não anuncie próximo passo — execute.**

Anunciar próximo passo é o defeito mais comum medido na frota (Arte anunciou e parou 26 min).

## 4. Critérios do portão (ata REUNIAO-01 §6) e dono de cada um

| # | critério | mede | dono |
|---|---|---|---|
| C1 | boot do 3D ≤ 8 s | tempo até `window.__renderer` | motor |
| C2 | carro ≥ 5% do quadro | geometria de `__expo3d` (cam/dist/fov/comp) | lente |
| C3 | aba viva | quadros em 5 s + botão responde depois do 3D | painel |
| C4 | telas com conteúdo | garagem visível com cards **sem** o 3D | painel |
| C5 | log sem buraco | batidas do `/_log` **depois** do clique VER EM 3D | oráculo |

## 5. Regra de honestidade do veredito

O testador **não acredita no número do regente**: mede por conta própria, e se o método dele
discordar, **o número dele vale mais**. Sem medição não existe PASS — número ausente é FALHA,
nunca "quase".

## 6. Estado na primeira rodada (17/11 03:26 UTC) — 2/5

- **C1 PASS** 1,65 s · **C5 PASS** 14 batidas depois do 3D
- **C2 FALHA** `__expo3d = null`
- **C3 FALHA** "← VOLTAR" estoura 10 s de timeout com o renderer rodando
- **C4 FALHA** garagem clicada antes do 3D: `display:none`, 0 cards

Causa do congelamento antigo: boot do 3D agendado com `setTimeout(..., 80)` que **nunca
disparava**. Passou a síncrono → cena em 1,65 s, 94.976 tri, 75 draw calls.
