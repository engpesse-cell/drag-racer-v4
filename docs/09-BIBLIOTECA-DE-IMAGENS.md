# 09 — BIBLIOTECA DE IMAGENS DO DRAG RACER V4 (versão consolidada)

Fonte: plano do GPT (BIBLIOTECA MESTRA DE ARTE v1.0) cruzado com o que o regente já
produziu. **Onde o plano dele é melhor, ele manda; o que já está feito, já está feito.**

## O que muda em relação ao meu primeiro recorte

Ele ampliou de 45 para **~165–200 arquivos** e acertou em três pontos que eu não tinha:

1. **Personagens recorrentes com identidade fixa** e figurantes por *famílias de
   aparência* — 23 personagens recorrentes nomeados, não 16 genéricos.
2. **Ecossistema completo**: não só mecânico e vendedor, mas instrutora, juiz,
   comissária, policial rodoviário, narrador, leiloeiro, colecionadora, gerente de
   equipe.
3. **Zonas de composição A/B/C** (25–35% menu · 50–65% protagonista · 10–20%
   indicadores) e uma tabela de qual lado fica limpo por ambiente — isso eu não tinha
   formalizado e já vale para as imagens em produção.

## Regras de produção (valem para tudo)

- Personagem recorrente: **1 imagem-mestre de identidade + retrato + busto + corpo
  inteiro + 4–8 poses + 4–7 expressões + ficha de roupa**. Figurante: família de
  aparência, sem ficha.
- **6 documentos visuais mestres** antes de escalar: garagem, pista, carro, luz,
  personagem, paleta.
- Mesma pista em climas/horários diferentes — nunca cinco pistas diferentes.
- Marca fictícia própria (APEX PERFORMANCE, RFX, VTX, GRP) — não usar marca real.
- Área limpa por ambiente: garagem=esquerda · oficina=esquerda+faixa inferior ·
  showroom=esquerda · largada=laterais · corrida=faixa superior · pódio=direita ·
  car show=esquerda · leilão=laterais.
- Metadados obrigatórios (`metadados/SCHEMA.json`), 9 critérios de aprovação.
- Arte de fundo ≠ modelo 3D: cenário é foto; carro que gira/pinta é 3D.

## Contagem por onda (meta dele)

| Onda | Escopo | Arquivos |
|---|---|---|
| **1 — O jogo existe** | logo, garagem, oficina, dinamômetro, pistas, linha de chegada, boxes, carros de referência, mecânico-chefe, instrutora, rivais, troféus, árvore de largada | **45–55** |
| **2 — O mundo ganha vida** | vendedores, policiais/fiscais, Car Show, patrocinadores, mais pistas e climas, avatares, figurantes | **65–75** |
| **3 — Universo completo** | secundários, leilão, ferro-velho, restauração, campeonatos, urbano, mais objetos | **55–70** |

## Já produzido (não refazer)

| asset | estado |
|---|---|
| LOG-001 emblema | **feito** (renderizado + vetorial de reserva) |
| ENV-012 pista principal (noite) | **feito** — splash 01 |
| ENV-012 variante entardecer | **feito** — splash 04 |
| ENV-012 variante chuva | **feito** — splash 07 |
| ENV-002 oficina (motor) | **feito** — splash 03 e 05 |
| ENV-001 garagem | **feito** — garagem_s20261116_v3 |
| ENV-013 largada/pré-corrida | **feito** — precorrida_s20261116_v3 |
| OBJ troféu/pódio | **feito** — splash 08 e resultado_s20261116_v3 |
| cockpit POV | **feito** — splash 06 |
| torcida/arquibancada | **feito** — arquibancada-publico (antiga, refazer na onda 2) |

## Próximo lote (começa agora, Onda 1)

Faltam da Onda 1, por ordem de impacto na tela:

1. **ENV-001 garagem dia** + **ENV-002 oficina dia** (variantes das mestres).
2. **ENV-015 linha de chegada** e **ENV-016 boxes**.
3. **Personagens**: Marco (mecânico-chefe), Elena (instrutora), Alex e Maya (rivais) —
   cada um com mestre + retrato + busto.
4. **OBJ**: árvore de largada isolada, troféu isolado em estúdio, placa de recorde.

Cada lote: placa ligada → gera → aprova no checklist → publica → **placa desligada**.
