# AUDITORIA UX/UI DO JOGO — 18/11/2026

Dupla: Hermes (mede no navegador real) + GPT (codex exec, `_pergunta_gpt_ux_dupla.md` e
`_pergunta_gpt_teclado.md` em `/root/lab-cru/`). Referência-base do dono: **Drag Racer V3**
(`/root/_video_ref/dr3.swf` + `shots/s00..s16.png`), o jogo inteiro baixado e já estudado.

## 0. O que a referência ensina (medido nas 17 telas do DR3)

- **Menu é lista de TEXTO, não caixa de botão.** O DR3 não tem um único botão com moldura no
  caminho principal: o item é texto; o selecionado ganha peso/cor e um painel ao lado diz o que
  ele faz. A ação primária é uma palavra grande no rodapé (**CONTINUE**).
- **"PRESS SPACE TO SKIP"** na abertura: o jogo avisa, no primeiro segundo, que o teclado é o
  controle. Não existe caminho que exija mouse.
- Por isso a decisão do dono ("texto clicável em vez de botão") não é gosto: é o padrão do
  jogo que ele apontou como referência.

## 1. Defeitos MEDIDOS na janela do dono (678×322), antes da correção

Playwright headless, viewport 678×322, dpr 2. Scripts em `/root/arrancada/_ux/`.

| # | Tela | Medida | Consequência |
|---|---|---|---|
| 1 | login | botão ENTRAR em y=309, altura 74 → termina em **y=383** (61 px abaixo da janela) | a porta do jogo fica cortada; só se entra rolando |
| 2 | menu | 6 itens de **646×74 = 504 px** numa janela de 322 | só 2 de 6 aparecem; Loja, Pista, Ranking e Perfil fora da dobra |
| 3 | menu/loja | botão **LOG** (vermelho, z-index 2147483647) sobreposto **67×19 px** em "Dinamômetro" e "Loja" | clique na borda do item abria o log; o vermelho da marca era lido como ação principal |
| 4 | pré-corrida | botão **LARGAR em y=2408** | 7,5 telas de rolagem para largar |
| 5 | loja | 6 de 9 carros com **"null hp · null Nm"** | ficha mentindo na tela de compra |
| 6 | todas | **0 navegação por teclado**: seta ↓/↑/Enter/Esc não faziam nada; só Tab (3 alvos, começando no LOG) | o jogo de PC não se joga sem mouse |
| 7 | todas | foco inicial caía no "← VOLTAR" (primeiro no DOM) | ENTER na abertura saía da tela |

## 2. O que foi corrigido nesta rodada (com prova)

- `hub.js`: bloco `@media (max-height:420px)` — em janela baixa o menu vira **grade 2×3 com
  linhas de 44 px** (alvo mínimo de controle), cabeçalho compacto, e a pré-corrida prende o
  LARGAR no canto (right:12px / bottom:10px) com a lista de carros em coluna que rola.
- `hub.js`: módulo **navegação só-teclado** — `↑ ↓ ← →` (com consciência de coluna: ↓ desce uma
  linha), `Home/End`, `Enter/Espaço` age, `Esc/Backspace` volta, `Tab` continua funcionando.
  Foco real de DOM (`element.focus()`), nunca cursor falso; anel de 2 px + barra vermelha de
  seleção (forma, não só cor); foco nasce na ação primária (ENTRAR / LARGAR).
  As setas só navegam **com o hub aberto** — na corrida o teclado é do carro.
- `log.js`: LOG virou chip neutro no cabeçalho, `tabindex=-1`, atalho **F9**; saiu da área de
  clique do menu e deixou de ser o vermelho da ação primária.

Prova (`_ux/prova-teclado.json`, `_ux/ab-teclado-mouse.py`):

- documento **678×322** em login, menu e pré-corrida (0 item fora da janela fora de rolagem);
- caminho **só teclado**: login → ENTER → menu → setas → ENTER → pré-corrida → setas até o
  LARGAR → ENTER → corrida (`pista3d` montado + HUD);
- **A/B mouse × teclado no LARGAR: mesmo destino** (hub fechado, canvas `pista3d`, mesmo HUD);
- `Esc` na corrida **não** abre o hub; 0 erro de JS em todas as passagens.

## 3. Ainda aberto (fila da próxima rodada)

1. **Ficha nula na loja** (6 de 9 carros) — dado, não design: `carros.json` sem hp/Nm publicados.
2. **"↓ Mais · 1–6 de 9"** nas listas que rolam (pré-corrida, loja): jogo não usa barra de
   rolagem, precisa indicador textual de excedente.
3. **`inert` nas telas escondidas** (hoje são `display:none`, mas o foco pode escapar no Safari).
4. **Restaurar foco** ao voltar para a tela anterior (hoje volta para o primeiro item).
5. **Resultado/timeslip**: separar RT, 60 ft, 330 ft, ⅛ mi e velocidade de chegada (padrão NHRA
   citado pelo GPT) — hoje a tela não tem essa árvore.
6. **Shift light / janela de troca**: medir atraso entre evento do motor e quadro com indicação
   (P95 ≤ 50 ms no verde/queima, ≤ 100 ms em marcha/nitro).

## 4. Rubrica de aceite (GPT, com número)

| Eixo | Reprova se |
|---|---|
| Contraste | texto essencial < 4,5:1 · sinal gráfico < 3:1 |
| Alvo | controle comum < 24 px · controle de corrida < 44 px |
| Fonte | rótulo < 12 px · dado de corrida < 16 px · marcha < 28 px |
| Densidade | > 5 grupos simultâneos · HUD opaco > 25% da tela · ≥ 1 px de rolagem/corte de controle essencial |
| Hierarquia | marcha < 1,5× a velocidade · menu/pausa/resultado com ≠ 1 ação primária |
| Paleta | > 4 cores semânticas · estado crítico só por cor |
| Feedback | P95 > 50 ms (verde/queima/janela de troca) · P95 > 100 ms (marcha/nitro/pausa) |

## 5. Referências de padrão por tela (GPT, jogos reais)

GT7 (garagem com carro ativo + 3 atributos; instrumentos agrupados na base; redline no arco),
CSR 2 (faixa de RPM de largada; shift light colada ao RPM), NHRA Legends (árvore de largada e
timeslip), BeamNG (abas Física/Som com gráfico principal e controles fixos), Xbox XAG 112 +
W3C APG (foco direcional previsível, retorno ao ponto de origem).
