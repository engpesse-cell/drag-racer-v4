# BRIEF — ARRANCADA · versão visual 2026 (protótipo jogável em código)

Você é o **diretor de arte e game designer** do ARRANCADA, um jogo de arrancada (drag racing) em
navegador. Sua entrega é **código de verdade** (HTML/CSS/JS puro) que será colocado no site —
não imagem, não mockup em Figma, não PDF. Quem abre a página tem que conseguir clicar, navegar,
largar e ver a corrida acontecer na tela.

---

## 0. DIVISÃO DE TRABALHO (leia antes de tudo)

| Parte | Dono |
|---|---|
| **Visual: telas, hierarquia, tipografia, cor, motion, HUD, feedback, fluxo, copy, game design da experiência** | **VOCÊ** |
| Física do carro, motor (WASM engine_sim), som, câmbio real, câmera 3D, telemetria medida, 3D dos carros | **nós** (equipe Hermes) |

Consequência prática, e é regra dura:

- **Você NÃO implementa física.** Nada de calcular aceleração, escorregamento, marcha, RPM.
- A interface é **burra por contrato**: ela só **desenha** o estado que recebe e **emite** ações.
- Para a tela ficar viva sem a nossa física, você escreve **um piloto automático de demonstração**
  (`demo.js`) que inventa uma passada plausível de 402 m. Esse arquivo tem que ser **removível em
  1 linha** (flag `DEMO = true/false` no topo) porque no jogo final quem manda é o nosso motor.

---

## 1. O PRODUTO

ARRANCADA — arrancada de 201 m / 402 m / 804 m, 3D, navegador, em português do Brasil, moeda BRL.
Um carro por vez, dois carros na faixa (você e o adversário), árvore de largada, câmbio manual
(troca de marcha), nitro, desgaste/temperatura, dinheiro e peças (preparação), ranking local,
modo história com rivais.

Hoje o jogo **funciona** e é **visualmente fraco**: parece painel de programa, não jogo. O dono
quer ver como ficaria a versão **2026** — mesma alma, cara nova.

Site onde vai rodar: `https://bancada.listerfy.com.br/` (raiz) e o link de trabalho
`https://bancada.listerfy.com.br/_arrancada/`. Você pode abrir os dois para ver o estado atual.

---

## 2. TELAS-ALVO (todas obrigatórias)

| # | Alvo | Obrigação |
|---|---|---|
| 1 | **678 × 322 px** | é a janela real em que o dono testa. **Tem que caber tudo, sem barra de rolagem.** É a prioridade máxima. |
| 2 | **390 × 844** | celular retrato. |
| 3 | **1440 × 900** | desktop. |

Em 678×322 nada de "versão reduzida quebrada": ou a informação cabe, ou você **corta com critério**
e diz no DESIGN.md o que cortou e por quê. Fonte mínima 11 px; número principal ≥ 26 px; alvo de
clique ≥ 32×32 px.

---

## 3. ESTADO ATUAL MEDIDO (o que já existe, para você não reinventar)

O jogo no ar hoje tem 8 telas de hub + corrida + resultado, todas navegáveis, 0 erro de página:

`login → menu → garagem → pré-corrida → dinamômetro → loja & preparação → ranking → perfil` +
`#corrida` (HUD) + `resultado`.

Defeitos visuais medidos hoje (são o alvo do seu trabalho):

1. **HUD de corrida**: conta-giro pequeno no canto inferior esquerdo, km/h e marcha soltos no centro
   sem hierarquia, nitro/temperatura espremidos na direita, botão de debug "LOG" **por cima** do
   HUD, nada indica zona de redline ou próximo ponto de troca.
2. **Pré-corrida**: cards de distância (201/402/804) e de carro flutuando sobre a foto, sem
   agrupamento; o painel do adversário não tem cara de duelo.
3. **Menu**: grade de 6 cards iguais — parece menu de painel administrativo, não de jogo.
4. **Nenhuma tela usa as 4 personagens** que já temos geradas.
5. **Resultado** mostra ET/velocidade em texto, sem leitura de "ganhei por tanto".
6. Nada de motion: transições são cortes secos; nenhuma comemoração de vitória.

---

## 4. IDENTIDADE DE MARCA (obrigatória — já aprovada)

Marca **ARRANCADA** (duas faixas saindo de uma linha de largada vermelha). Brand book em
`arte/brand/BRAND-BOOK.html` e `arte/brand/marca.svg`. Logo em `arte/lote/logo-v4-prova.png`.

| Papel | Hex | Uso |
|---|---|---|
| Tinta (fundo) | `#090B0F` | fundo, céu, noite |
| Grafite | `#171B22` | asfalto, painéis |
| Vermelho | `#C91F2C` | largada, alerta, marca — **nunca preenche área grande** |
| Cinza aço | `#BFC4CB` | texto, réguas |
| Papel | `#F5F3EF` | fundo claro oficial |
| Tinta pura | `#0E1116` | logo sobre papel |
| Aprovado (medidor) | `#5FD08A` | só leitura/medição, não é cor de marca |

Proporção: **80% tinta/grafite · 14% cinza · 6% vermelho**.

Tipografia: **Barlow Condensed** (display, caixa alta, letter-spacing +0,06em, entrelinha 0,92) +
texto em caixa mista. **Números tabulares** em tudo que corre (rpm, km/h, tempo, ET, R$).
Escala: 84 / 56 / 34 / 26 / 18 / 15 / 12 px. Nada de serifada, nada de script.
Fontes locais: `../fonts/BarlowCondensed-400.woff2`, `-700.woff2`, `SairaCond-600/700.woff2`,
`Rajdhani-600/700.ttf`, `JetBrainsMono-400/700.woff2`, `Inter-var.ttf`, `RobotoMono-var.ttf`
(copie para `proto-2026/fonts/` e use `@font-face` local — **não** dependa de CDN para a fonte principal).

### Proibido no visual (o dono rejeita explicitamente)
- Roxo, neon, glow, "cyberpunk genérico", gradiente colorido em botão.
- Cartão arredondado 20 px com sombra difusa e vidro fosco (cara de SaaS/dashboard).
- Emoji em interface. Ícone de biblioteca genérica sem função clara.
- Texto dentro de imagem. Texto gerado por IA dentro de PNG.
- Foto de banco de imagens. Marca de terceiro (nada "inspirado" em Forza, NFS, GT com logo deles).

### Faça (o que o dono chama de "2026")
- Sensação de **instrumento**: número grande, régua fina, tipografia condensada, muito preto.
- **Profundidade por luz e recorte**, não por sombra borrada.
- Motion curto e funcional (120–260 ms), com feedback no toque/tecla.
- Vermelho como evento: largada, redline, queimou, perdeu.

---

## 5. ENTREGÁVEL (arquivos exatos, nesta pasta)

```
proto-2026/
  index.html          ← entra no site e abre o jogo (ponto de entrada único)
  estilo.css          ← todo o CSS
  ui.js               ← telas, navegação, render do HUD (nada de física)
  demo.js             ← piloto automático de demonstração (removível por 1 flag)
  contrato.js         ← adaptador: recebe estado do nosso motor / emite ações para ele
  DESIGN.md           ← suas decisões de game design + o que cortou em 678×322 + mapa de telas
  arte/               ← atalho para a arte existente (leia, reaproveite) — NÃO edite
  fonts/              ← cópia das fontes que você usar
```

Regras técnicas:

- **Zero build.** Abrir `index.html` por HTTP e funcionar. Sem npm, sem bundler, sem framework,
  sem three.js (a cena 3D é nossa). JS clássico, `var`/`const` ok, sem `import` (ou só `type=module`
  se funcionar por HTTP sem build).
- **Zero dependência externa que possa cair** (nada de CDN para CSS/JS/fonte principal). Arte vem
  de `arte/`.
- `?tela=menu|garagem|pre|corrida|resultado|loja|ranking|perfil|historia|dino` abre direto numa tela
  (para screenshot e QA).
- Tecla `H` mostra/esconde uma **barra de inspeção** (não pode sobrepor HUD em uso normal).
- Todas as telas navegáveis **por teclado e por mouse/toque** (Tab/Enter/setas e clique).
- Acessibilidade mínima: foco visível, `prefers-reduced-motion`, `aria-label` nos botões de ícone.

---

## 6. CONTRATO DE COSTURA (a parte mais importante)

`contrato.js` publica a API que o nosso motor vai chamar. Não mude os nomes.

```js
// O NOSSO motor chama isto (a UI só desenha):
window.ARRANCADA_UI = {
  tela(nome, dados),          // 'menu'|'garagem'|'pre'|'corrida'|'resultado'|'loja'|...
  estado(snapshot),           // 1 chamada por quadro durante a corrida (shape abaixo)
  arvore({ fase, t }),        // fase: 'apagada'|'vermelho'|'ambar'|'verde'; t: segundos
  resultado(obj),             // shape abaixo
  mensagem(texto, tipo),      // tipo: 'info'|'aviso'|'ruim'
  carteira({ saldo })         // BRL
};

// A UI emite ações para o nosso motor:
window.ARRANCADA_ACOES = {
  largar(), gas(pressionado), marcha(n), nitro(pressionado), pausar(),
  escolherCarro(id), comprarPeca(id), instalarPeca(id), trocarTela(nome)
};
```

`snapshot` (por quadro, na corrida) — **use exatamente estes campos**, o resto é invenção:

```js
{
  carro: { x,        // metros percorridos
           v,        // m/s
           rpm, marcha, patinando, cortou, emTroca, temp, quebrado, slip },
  cfg:   { redline, marchas: [..rpm de troca..], final, picoTq, picoPotHp },
  tempo,             // s desde o verde
  distancia,         // metros da prova (201 | 402 | 804)
  reacao,            // s (null antes de reagir; <0 = queimou)
  rival: { x, v, marcha },
  kmhMax
}
```

`resultado`:

```js
{ foul, venceu, et, trap /* km/h na chegada */, reacao, etRival, dif /* s de diferença */ }
```

Onde falta dado, a tela escreve **"—"** com rótulo honesto (`SEM LEITURA`, `NÃO AQUECE`,
`CURVA NÃO PUBLICADA`). **Nunca invente número.** Essa é regra do dono e já vale no código atual.

---

## 7. TELAS — o que cada uma mostra

Especifique layout em texto no `DESIGN.md` e implemente. Conteúdo obrigatório:

**1. Entrada / login** — marca, nome do piloto, botão entrar. Sem senha, sem e-mail (é local).

**2. Menu / hub** — é a porta do jogo. Deve parecer jogo, não menu de admin. Destinos:
`HISTÓRIA`, `GARAGEM`, `PISTA` (corrida livre), `LOJA & PREPARAÇÃO`, `DINAMÔMETRO`, `RANKING`,
`PERFIL`. Mostre o carro atual e a carteira sempre visíveis.

**3. Garagem** — vitrine de carros (temos 21 modelos, 8 com corpo 3D). Card com nome, motor,
hp/nm (ou `NULL HP` quando não houver ficha), tração, e estado (pronto / sem corpo 3D). Carro
selecionado em destaque com ficha técnica. Ação: escolher e ir para a pista.

**4. Pré-corrida (staging)** — o duelo antes da faixa: distância (201/402/804), seu carro x carro
do adversário, superfície, pneu, e o botão **LARGAR**. Aqui é onde a arte de cenário entra cheia.

**5. Corrida (HUD)** — ver seção 8.

**6. Resultado** — VITÓRIA/DERROTA em peso, telemetria (ET, velocidade de chegada, reação,
diferença para o rival, 60 ft quando houver), prêmio e saldo novo, e as saídas: `REVANCHE`,
`PRÓXIMO DUELO`, `PREPARAÇÃO`, `MENU`.

**7. Loja & preparação** — 6 slots (motor, câmbio, diferencial, embreagem, pneu, acessório),
18 peças por slot com **preço novo** e **preço usado**, efeito medido, e comparação `ATUAL → COM A
PEÇA`. Estados de copy obrigatórios: `Instalada no EJ25` · `Faltam R$ X para comprar esta peça` ·
`Usada · 78% de condição · R$ 5.200` · `Incompatível com o EJ25` · `Efeito sem medição publicada` ·
`Compra não concluída. Seu saldo continua em R$ X`.

**8. Ranking** — recordes do aparelho (ET, velocidade, 60 ft), sem inventar jogadores online.

**9. Perfil** — corridas, vitórias, carteira, carro atual, conquistas simples.

**10. Dinamômetro** — curva de torque/potência **só quando o dado existir**; senão a tela explica
o que falta. (Hoje o dado não existe: desenhe o estado vazio com dignidade, não uma linha falsa.)

**11. História** — 2 fases (Copacabana → Golden Gate), 4 personagens com retrato já gerado:
`ch-instrutora-elena` (apresenta a meta), `ch-mecanico-marco` (explica peça na preparação),
`ch-rival-alex` (duelo 1), `ch-rival-maya` (chefe). Regra: **1 retrato por vez**, 1–2 linhas de
fala, avanço por toque/tecla, botão pular. Retrato **nunca** vira grade de avatares nem card com
foto: ele entra numa cena ligada à ação da tela.

---

## 8. HUD DE CORRIDA — o coração da entrega

Informação disponível (seção 6). Você decide hierarquia e posição. Exigências:

- **Conta-giro** legível em 678×322: zona de redline e **ponto de troca** visíveis; shift light.
- **Marcha** e **km/h** como os dois números que o olho acha em 0,3 s.
- **Progresso da prova**: `0 / 402 m` e cronômetro.
- **Nitro**, **temperatura**, **pedal** — presentes, mas subordinados.
- **Árvore de largada** (vermelho → âmbar → verde) precisa ser o evento visual da largada, com
  reação em segundos aparecendo e ficando na tela. Reagir antes do verde = queimou (vermelho).
- **Adversário**: dá para saber se está na frente ou atrás **sem ler número** (barra/posição).
- **Zona de troca**: sinal claro de "troque agora" (não pode depender de ler rpm).
- Nada de elemento sobreposto: o botão de debug/inspeção nunca cobre HUD em uso normal.
- Em 678×322 **tudo isso tem que caber**. Ordem de corte, se precisar: primeiro o que é decoração,
  por último número que decide a corrida. Escreva a ordem no `DESIGN.md`.

---

## 9. ARTE QUE JÁ TEMOS (reaproveite à vontade; recorte, escureça, desfoque, use como fundo)

Você pode **reaproveitar** estas artes ou **fazer novas em código** (SVG/canvas/CSS). Não gere
bitmap, não use imagem de fora. Se uma arte não servir à sua direção, diga no DESIGN.md.

| Arquivo (em `arte/`) | px | O que é |
|---|---|---|
| `lote/tela-login.png` | 1280×720 | fundo de tela de entrada |
| `lote/tela-lobby.png` | 1280×720 | fundo de lobby |
| `lote/tela-loja.png` | 1280×720 | ambiente de loja/oficina |
| `lote/tela-ranking.png` | 1280×720 | fundo de ranking |
| `lote/tela-perfil.png` | 1280×720 | fundo de perfil |
| `lote/tela-resultado.png` | 1280×640 | fundo de resultado |
| `lote/menu-garagem.png` | 1280×640 | garagem com carro |
| `lote/v4-garagem.png`, `v4f-garagem.png` | 1344×768 | garagem alternativa |
| `lote/v4-hero-largada.png` | 1344×768 | largada, hero |
| `lote/v4-motor.png`, `v4f-motor.png` | 1344×768 | motor em close |
| `lote/cenario-dia.png` / `-v2` / `-derivado` | 1280–1536×640 | pista de dia |
| `lote/cenario-noite.png` / `-v2` | 1280–1536×640 | pista à noite |
| `lote/cenario-entardecer.png` / `-v2` / `-derivado` | 1280–1536×640 | entardecer |
| `lote/pista-chuva.png` | 1536×640 | pista molhada |
| `lote/asfalto-512.png`, `asfalto-textura.png`, `asfalto-tileavel.png`, `asfalto-tile-2x2.png` | 512–1024² | textura de asfalto (tile) |
| `lote/arquibancada-publico.png` | 1536×512 | arquibancada com público |
| `lote/skyline-cidade.png` | 1536×512 | skyline |
| `lote/muro-cerca.png` | 1536×384 | muro/cerca |
| `lote/emblema-arrancada.png` | 768×768 | emblema |
| `lote/badge-ranking.png` | 768×768 | selo de ranking |
| `lote/logo-v4-prova.png` | 1200×460 | logo ARRANCADA com prova |
| `lote/garagem-carro-3q.png` | 880×495 | carro 3/4 para vitrine |
| `lote/capa-divulgacao.png` | 1536×864 | capa |
| `brand/marca.svg`, `brand/BRAND-BOOK.html` | vetor | marca e brand book |
| `lote/lote1/env-001-garagem-dia.png` | 1536×864 | garagem (dia) |
| `lote/lote1/env-002-oficina-dia.png` | 1536×864 | oficina (loja) |
| `lote/lote1/env-015-linha-chegada.png` | 1536×864 | linha de chegada |
| `lote/lote1/env-016-boxes.png` | 1536×864 | boxes |
| `lote/lote1/ch-instrutora-elena.png` | 1536×864 | personagem: instrutora Elena |
| `lote/lote1/ch-mecanico-marco.png` | 1536×864 | personagem: mecânico Marco |
| `lote/lote1/ch-rival-alex.png` | 1536×864 | personagem: rival Alex |
| `lote/lote1/ch-rival-maya.png` | 1536×864 | personagem: rival Maya (chefe) |
| `lote/lote1/obj-arvore-largada.png` | 1536×864 | árvore de largada (objeto) |
| `lote/lote1/obj-trofeu-estudio.png` | 1536×864 | troféu |

Obs.: existem também `tela-*` em 1280×720 já antigas — se a sua direção for melhor sem elas,
**não use**. Arte fraca não entra só para "aproveitar".

**Cena 3D**: o visual da corrida é nosso (three.js). No protótipo, reserve a área dela como
`<div id="cena">` com `background-image` de cenário + um carro (pode ser `garagem-carro-3q.png`
tratado, ou silhueta vetorial). Se existir `window.CENA3D`, ela monta o canvas dentro desse div;
senão fica a arte. A composição do HUD tem que funcionar **sobre foto** e **sobre 3D claro/escuro**
— garanta contraste com véu/régua, não com sorte.

---

## 10. CRITÉRIOS DE ACEITE (números — eu vou medir)

1. `index.html` abre por HTTP com **0 erro de console** e **0 requisição 404**.
2. **678×322**: nenhuma barra de rolagem, nenhum elemento cortado, todas as 11 telas acessíveis,
   nenhum texto < 11 px, nenhum alvo de clique < 32×32 px.
3. **390×844** e **1440×900**: mesma coisa, sem overflow horizontal.
4. Corrida termina em **resultado** navegável por teclado, sem mouse.
5. Contraste: texto ≥ 4,5:1; número grande ≥ 3:1 sobre o fundo real (medido no pixel).
6. Nenhuma string de placeholder (`Lorem`, `TODO`, `xxx`, `000`) visível.
7. `?tela=` funciona para todas as telas.
8. Desligar `DEMO` não quebra a página (fica em estado "aguardando motor").

---

## 11. COMO ENTREGAR

1. Escreva os arquivos direto nesta pasta (`proto-2026/`).
2. `DESIGN.md` com: mapa de telas (fluxo), hierarquia do HUD, o que cortou em 678×322 e por quê,
   decisões de game design que você tomou, e o que você faria na versão 2.
3. No fim, responda em 10 linhas: o que entregou, o que ficou de fora, e os 3 riscos visuais que
   você vê no nosso jogo atual.
