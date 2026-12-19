# REVISÃO DE UX/UI — 11 TELAS DO JOGO (18/11/2026)

Dupla, como o dono pediu: **GPT** (Codex CLI, skill `review-ui-design`) revisa os prints e
escreve a regra; **eu** (Diretor de Arte) capturo no build NO AR, meço no navegador e aplico.
Skill de apoio no meu lado: `ux-audit` (16 dimensões, achado sem evidência = hipótese).

Fonte desta revisão: o build publicado `https://bancada.listerfy.com.br/` — não o lab.
Prints em `conhecimento/ux/shots/desktop/`, medida em `medicao-desktop.json`.

---

## 0. A pergunta do dono, respondida com fonte

> "Para jogo é mais legal texto clicável do que botão?"

**Sim — para destino. Botão só para comando.** Isso não é gosto: é o padrão do jogo que ele
apontou como referência. Medido nas 17 telas extraídas do Drag Racer V3 (`/root/_video_ref/shots`,
sessão irmã): o DR3 **não tem um único botão com moldura** no caminho principal — o item é
texto, o selecionado ganha peso e um painel ao lado diz o que ele faz; a ação primária é uma
palavra grande (**CONTINUE**). E o jogo abre com **"PRESS SPACE TO SKIP"**: o teclado é o
controle, dito no primeiro segundo.

Regra que passa a valer no projeto:

| Papel | Forma | Onde |
|---|---|---|
| **Destino** (ir para uma tela) | linha de texto, altura 48–52 px, Rajdhani 17–28 px, hairline entre linhas, marcador de seleção à esquerda | menu/hub, garagem, loja |
| **Comando** (fazer a coisa) | botão preenchido no vermelho de marca, 64 px de altura | LARGAR (pré-corrida), ENTRAR (login) |

Hoje o hub tem **6 cartões de 84 px, mesmo peso, mesmo raio 8 px, mesma borda** — PISTA pesa
igual a PERFIL. É "hierarquia achatada", o defeito nº 1 do anti-slop de jogo. Medido no ar:
grade de 4 colunas × 2 linhas, e a segunda linha **passa por cima do teto do carro**.

---

## 1. Veredito por tela — 8 medidas pelo GPT nos prints de 1440×900

| tela | P0 | P1 | P2 | veredito em 1 linha |
|---|---:|---:|---:|---|
| 01 login | 0 | 1 | 0 | o aviso "progresso fica neste aparelho" se perde no cinza sobre os faróis |
| 02 menu | 0 | 2 | 0 | cartões invadem o palco do carro; volta com nome errado ("MENU" × "VOLTAR") |
| 03 dinamômetro | 0 | 2 | 0 | ficha sobre áreas claras da oficina; grade 0–6500 vazia domina a tela |
| 04 loja | 0 | 1 | 1 | "NULL HP · NULL NM" na ficha de 6 de 9 carros |
| 05 pré-corrida | 0 | 4 | 0 | LARGAR coberto pelo LOG; eixos "NÃO AQUECE"/"SEM LEITURA" contradizem a instrução; instrução não diz as teclas |
| 06 ranking | 0 | 0 | 1 | pódio escreve "2 · 1 · 2" |
| 07 perfil | 0 | 1 | 0 | carteira sem corridas e vitórias, que o card do hub anuncia |
| 08 garagem | 0 | 4 | 1 | texto cortado pelo painel; prévia e miniatura com carros diferentes; 1.270 kg × 1.400 kg para o mesmo carro |
| **total** | **0** | **15** | **3** | garagem, pré-corrida e menu concentram o problema |

Nenhum P0 nas 8 telas de navegação: o jogo não está quebrado, está **sem direção de jogo**.
Achados completos, com região do print e correção: `gpt-revisao-telas.md` (15 P1 + 3 P2).

---

## 1b. Corrida, pausa e resultado — as 3 telas que o GPT não recebeu (revisadas por mim)

**O defeito de arte nº1 do jogo inteiro, e ele não está em nenhum menu:** o hub é
fotorrealista (garagem de estúdio, carro azul) e a **corrida é low-poly com carro magenta**.
São dois jogos no mesmo produto. E magenta/roxo é justamente o que a direção de arte proíbe.
Medido em `09-corrida.png` e `11-resultado.png`: carro do jogador azul chapado sem material,
rival magenta com capô branco, torcida em blocos coloridos (Kenney). Nada disso pertence à
paleta tinta/vermelho/prata.

**09 corrida (HUD).**
1. O carro do jogador é **cortado pela borda esquerda** do quadro (nariz fora da tela) e o
   guard-rail em primeiro plano fatia o carro na altura da roda: parece enterrado.
2. Árvore de largada: **duas colunas de 6 lâmpadas de 28 px flutuando no meio da pista**, sem
   poste, sem rótulo de qual coluna é a sua. O padrão (NHRA/APB) pede base, coluna marcada
   "SUA PISTA" e estado escrito (ALINHANDO · AGUARDE · LARGA · QUEIMOU).
3. Rodapé: 4 instrumentos com rótulo **CONTA-GIRO / KM-H de 10 px encostados na borda inferior**
   (y≈884 de 900) — o menor texto da tela é o nome do instrumento.
4. A linha de teclas ("ESPAÇO ACELERA · ↑ TROCA DE MARCHA…") está em **cinza claro sobre o
   asfalto claro**: contraste abaixo de 4,5:1, ilegível justo quando o jogador precisa dela.
5. O cronômetro **"1.180 s"** é o maior texto da tela e não tem rótulo; "reação 0,596 s" é o
   menor. A hierarquia está invertida em relação ao que decide a corrida.
6. **LOG** (debug) e o botão de pausa dividem o canto superior direito.

**10 pausa.** Mesma família de problemas: é camada sobre o HUD sem escurecer o fundo — fundo
vivo + texto claro competindo.

**11 resultado.**
1. **Não é timeslip.** Tem ET dos dois (3.416 × 5.818) e nada mais: **sem RT, sem 60 ft, sem
   330 ft, sem MPH de chegada, sem diferença**. O gênero se mede por essa árvore (NHRA).
2. Os números **flutuam sobre o asfalto sem painel**: branco sobre cinza ≈ 2,5:1 (reprova AA).
3. **Sobreposição medida no canto superior esquerdo**: o cronômetro "3.416 s" fica por baixo do
   rótulo "CHEGADA · 1 M" — dois blocos de texto no mesmo pixel.
4. Os instrumentos da corrida continuam **visíveis a ~40% de opacidade atrás do resultado**
   (conta-giro "6.3", marcha "2"): duas camadas de dado ao mesmo tempo.
5. **Nenhum botão**: só a dica "R corre de novo · G volta a garagem", em 11 px cinza. O
   resultado é a tela onde o jogador decide o que fazer — precisa de 2 comandos visíveis.

---

## 2. O que eu aplico agora (sem perguntar — é decisão técnica de arte)

**D1 · Hub vira lista de texto + 1 comando.** `arte/ux/hub-skin.js` — camada reversível (não
reescreve o hub, veste por cima): PISTA sai da grade e vira botão vermelho de comando (64 px)
com "⏎" sugerido, primeiro no DOM para a ordem do teclado casar com a ordem visual
(WCAG 1.3.2 / 2.4.3); GARAGEM · DINO · LOJA · RANKING · PERFIL viram linhas de **52 px** com
hairline, subtítulo em mono à direita e barra de foco de 2 px à esquerda (forma, não só cor).
Medido: a grade cai de **1180 × 193 px / 6 cartões de 97 px** para **534 px de largura com 6
linhas de 52 px**; o painel escuro entrou porque na 1ª versão o subtítulo caía sobre o carro
azul e sumia. Prova: `shots/desktop/12-hub-proposta.png` contra `02-menu.png`.

**D5 · Um jogo, um material.** O hub é foto de estúdio e a corrida é low-poly com rival
magenta. Enquanto os dois conviverem, o jogo não parece jogo em nenhuma das duas telas.
**Feito nesta rodada (meu arquivo):** `pista.js` — a camisa 6 da torcida era
`vec3(0.44,0.29,0.50)` = **roxo**, e as camisas 2/3/5 puxavam verde/amarelo/azul; no print
`09-corrida.png` a plateia lia como bloco arco-íris. Agora as 8 camisas saem só da paleta
(tinta #090B0F · tinta2 #171B22 · prata #BFC4CB · off-white #E8E4DA · vermelho #C91F2C, com dois
cinzas de massa). Sintaxe verificada (`node --check`). **Pendente de publicação** — o build no ar
só muda com o `publicar-arrancada.sh`, que espelha `*.js` de todos os cargos; quem publica é o
regente. Falta ainda (não é meu arquivo): o rival magenta e a carroceria low-poly, que saem de
`jogo.js`/`carrocerias`.

**D2 · Teclado é o controle, não o plano B.** O padrão já existe no hub (`hub.js` — setas,
Home/End, Enter/Espaço, Esc, Tab), medido como PASS. Falta o resto, e o critério de aceite é o
do jogo de referência: **as 11 telas com 0 cliques de mouse** — entrar, abrir, voltar, escolher
pista e carro, largar, acelerar, trocar marcha, pausar, retomar, concluir, voltar do resultado.
Falta hoje: `inert` nas telas escondidas, foco restaurado ao voltar, e a tecla escrita ao lado
de cada ação (hoje a instrução diz "segure o FREIO" sem dizer qual tecla).

**D3 · Garagem deixa de ser catálogo.** `arte/ux/garagem-skin.js` (mesma ideia: camada
reversível). Medido no ar, antes → depois:
- jogáveis entre os 8 primeiros: **1 → 8** (a ordem do arquivo trazia Honda Civic e Golf na
  frente; agora os 8 com carro vêm primeiro e os 13 restantes entram sob a faixa
  **"VITRINE · 13 SÓ FICHA E SOM"**);
- o texto do topo passa a caber na coluna dele: largura **520 → 300 px**, fim em **x=1099 →
  879** (o painel de prévia começa em ~890, ou seja, o corte acabou);
- cartão de vitrine: cor de texto **rgba(232,228,218,.45) → rgba(191,196,203,.82)** (sai de
  baixo de 4,5:1);
- teclado: setas passam a andar na grade (↓/↑ uma linha, ←/→ um cartão) — medido, 4 cartões
  distintos percorridos. `garagem-dom.js` **não tinha nenhum handler de teclado** (grep = 0).

**O que NÃO pegou na skin** (honesto): o selo "EM USO" não sabe qual carro está em uso (o id do
save não casa com o `data-carro` do cartão — 0 selos) e o "VER EM 3D" continua aparecendo
duas vezes (o botão do cabeçalho não é `button` dentro de `#garagem`). Esses dois só fecham no
`garagem-dom.js`, com id do save lido na criação do cartão — **é do Interface/Sistemas**, não de
uma camada por cima. A prévia seguir mostrando o Lexus azul com a ficha do Subaru também é dado
(arquivo de prévia), não CSS.

**D4 · Nada de texto de programador na tela do jogador.** Sai "Garagem e Pista saem do hub e
voltam pelo botão MENU", sai "escopo do dono", sai "NULL HP"; entra o estado com causa
("Potência e torque sem dados"). O LOG é debug: F9 e chip neutro, nunca o vermelho da ação.

---

## 3. Acionável por dono de arquivo

| arquivo | dono | o que entra |
|---|---|---|
| `hub.js` | Interface / Produtor | D1 (lista + comando), nomes de volta unificados, instrução redundante fora, "Toque/clique" → "selecione com ↑↓ e confirme com Enter" |
| `hud.js`, `estilo.css` | Interface | D2 no resto: teclas escritas ao lado da ação, foco restaurado, `inert` nas telas escondidas, foco visível ≥ 3:1 |
| `garagem-dom.js` / `garagem-preview.js` | Interface / Sistemas | D3: jogáveis primeiro, vitrine recolhida, miniatura = prévia |
| `carros.json` | Sistemas | hp/Nm nulos de 6 de 9 carros (dado, não design) |
| `pista.js` / cenário | **eu (Arte)** | palco do carro livre de sobreposição quando o hub mudar |
| medição | QA | aceite de 0 cliques de mouse + 0 sobreposição em cada tela |

---

## 4. Provas anexas

- `shots/desktop/01..11-*.png` — 11 telas no ar, 1440×900, device_scale_factor 1, 0 pageerror.
- `02-menu.png` × `12-hub-proposta.png` — antes/depois do hub (`arte/ux/hub-skin.js`).
- `08-garagem.png` × `13-garagem-proposta.png` — antes/depois da garagem (`arte/ux/garagem-skin.js`).
- `prova_hub.py` e `prova_garagem.py` — os scripts que medem antes/depois no build no ar.
- `gpt-boas-praticas.md` — referência de projeto: função de cada uma das 11 telas, texto ×
  botão, teclado (WCAG 2.2 / WAI-ARIA APG / Game Accessibility Guidelines), HUD, árvore de
  largada em 0,3 s, 10 defeitos anti-slop. Com fonte.
- `gpt-revisao-telas.md` — os 18 achados com evidência.
- `AUDITORIA-18-11.md` — auditoria da sessão irmã (janela do dono 678×322, correções no
  `hub.js`/`log.js`, rubrica numérica de aceite). Os dois laudos se somam: lá é a janela
  pequena, aqui é 1440×900.
- `/root/_video_ref/shots/s00..s16.png` — o Drag Racer V3 quadro a quadro.
