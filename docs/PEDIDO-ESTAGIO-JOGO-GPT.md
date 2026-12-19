Consultoria de PRODUTO — jogo DRAG RACER V4 (arrancada 3D, three.js, celular+desktop, pt-BR).
Responda em português, em TABELAS e listas numeradas, sem introdução, sem teoria genérica.
Onde der número, dê número (horas, dias, %, ordem). Não repetas o que já está feito — assume.

## OBJETIVO DO DONO AGORA (18/11)
"Áudio eu considero resolvido. Voltamos à força total para o jogo: telas, jogabilidade, modo
história, criação de personagens, imagens da loja, equipamentos, produtos, cenários — fazer tudo
se encaixar 100%."

## ESTÁGIO MEDIDO HOJE (build no ar https://bancada.listerfy.com.br/, HTTP 200, 37.064 B)

### 1. Telas — 8 de hub no ar + corrida + resultado
`login → menu → garagem → pré-corrida (pre) → dinamômetro (dino) → loja & preparação → ranking →
perfil`, mais `#corrida` (HUD) e `resultado` (VITÓRIA/DERROTA com telemetria 60 ft / ET / MPH).
Medido por Playwright 1440×900: 7 telas do hub no DOM (`login, menu, pre, dino, loja, ranking,
perfil`), todas abrem, **0 pageerror**. Texto real de cada uma:
- menu: `GARAGEM — OS 21 MODELOS · 8 COM CARRO | DINAMÔMETRO | LOJA & PREPARAÇÃO | PISTA |
  RANKING | PERFIL`
- dinamômetro: lê ficha do carro (EJ25: 276 hp, 363 Nm, corte 6500, 1400 kg) mas escreve
  **"a curva de torque completa não é exposta pela API pública — até expor, não se desenha
  linha que não existe"**, e `TROCAS: caixa não informada`, `MARCHAS: —`.
- loja: lista 9 carros, **6 com `NULL HP · NULL NM`** (BMW E36, Audi B2, Corvette C5, Supra 2JZ,
  LFA, Corvette Z06) e escreve **"Preparação (motor, pneu, câmbio) ainda não tem peça publicada"**.
- ranking: `Sem dados de corrida ainda`. perfil: `CARTEIRA: sem dados`.

### 2. Corrida 3D — renderiza
Cena de largada medida (screenshot): carro azul (corpo em código `codigo:ej25`), faixa
quadriculada, árvore de largada acesa em verde, HUD completo (conta-giro, km/h, marcha, nitro
2,4 kg, água 82°, acelerador %, 0/402 m, cronômetro). **Defeito de câmera medido:** um poste
atravessa o carro no take "CÂMERA LADO" e o carro sai de quadro pela esquerda; o carro ocupa
~9% do quadro. Física/motor **congelados por ordem do dono** (60 ft 2,35 s medido no EJ25).

### 3. Carros — 21 na vitrine, 8 jogáveis
Com corpo 3D e ficha: ferrari (458), corvette (Z06), ej25 (corpo em código), ej22b, bmw (E36),
ls (Corvette C5), 2jz (Supra), audi (B2). Sem corpo: 13 (civic, vr6, opala, c10, lfa, f1, shovel,
busa, trx, kohler, radial5, radial9, merlin, mustang, camaro, gtr, porsche, m3, evo, hellcat,
rs3, rx7, supra-vitrine). Arquitetura: **um carro = um arquivo** `carros/<id>.js` +
registro `carros/index.js` (massa, marchas, curva, mu, Cd, área, peças).

### 4. Som — infra pronta
Worklet próprio (`som-worklet.js`) + `engine_sim` (AngeTheGreat) em Web Worker lendo amostras
`.mr` reais (33 arquivos, uma por motor). Correção de 17/11: **contrapressão** (antes 901 blocos
tocados contra 88.191 perdidos). API `Som.estado()` devolve `{pronto, blocos, rpm, nivel, canto,
torcida, perdidos}`. Caveat honesto: em Chromium headless o `AudioContext` não inicializa
(`ctx: none`, `blocos: 0`) — a prova de som vale no navegador do dono, não nessa medição.

### 5. Loja / equipamentos — CATÁLOGO PRONTO, TELA NÃO LIGADA
`pecas/catalogos.js` publicado (`/pecas/`, HTTP 200): **6 slots × 18 peças**, cada uma com
`preco` novo, `precoUsado` e `efeito` MEDIDO no carro. Exemplos reais:
- motor: `ls7_cam` R$ 18.000 / usado 11.000 (curva nova, 655 Nm @ 4.800) · `ls7_cam_cab`
  R$ 42.000 / 26.000 (corte 7.400, 672 Nm)
- câmbio: `tr6060_curto` R$ 22.000 / 14.000 (relações 2,97… / final 3,90) · `dct7` (7 marchas)
- diferencial: final 3,90 R$ 9.000 / 5.200
- embreagem: reforçada R$ 6.500 / 3.800 (capacidade 900 → 1.150 Nm)
- pneu: rua barato R$ 2.600 / 900 (mu 1,42) · slick R$ 12.000 / 6.000 (mu 2,15)
- acessório: shift light de corrida R$ 1.450 / 940 (15 LEDs + buzzer + delta)
`pecas/index.js` instala/precifica/vende com condição 0..1. **A tela da loja não lê isso** —
mostra outra coisa e diz que não há peça.

### 6. Arte — existe, espalhada, quase nada ligada
- **35 artes de tela/cenário** (`arte/lote/`): `tela-login`, `tela-lobby`, `tela-loja`,
  `tela-ranking`, `tela-perfil`, `tela-resultado`, `menu-garagem`, `cenario-dia/noite/entardecer/
  chuva`, `asfalto-*`, `arquibancada-publico`, `emblema-arrancada`, `badge-ranking`, `v4-garagem`.
- **lote1 (17/11, 1280×720→1536×864, FLUX dev fp8, prompt+seed+steps salvos em .json):**
  12 ambientes (`env-001-garagem-dia`, `env-002-oficina-dia`, `env-015-linha-chegada`,
  `env-016-boxes`…) e **4 PERSONAGENS com retrato travado**: `ch-instrutora-elena` (34 anos,
  instrutora de arrancada à noite), `ch-mecanico-marco`, `ch-rival-alex`, `ch-rival-maya`.
  `aprovacao: "pendente"` em todos. **Ligados no jogo: 2** (env-001 no fundo da garagem,
  env-002 na loja). Nenhum personagem em nenhuma tela.

### 7. Modo história — especificado, zero código
`conhecimento/10-MODO-ESTORIA-E-CONTEXTOS.md`: 8 contextos com superfície, distância,
exigência de carro, elenco (4-6 pilotos + chefe), economia local (prêmio e custo de entrada
crescem juntos) e chefe que desbloqueia a fase seguinte — Brooklyn 201 m, Copacabana 402,
Golden Gate 402 (concreto/névoa), Rota 66 804, Tóquio 201-402, Dubai 804, Saara 402 (só 4x4),
evento profissional. Pedido de física: **μ por superfície** (asfalto 1,0 · concreto 0,85 ·
molhado 0,6 · terra 0,55 · areia 0,35), gate por tração/pneu, perda por patinagem.
No código hoje: **não existe fase nem piloto** — só 402 m e o `carros.json` de vitrine.

## O QUE EU JÁ SEI QUE NÃO PODE SER A RESPOSTA
- Não mandar recalcular potência/curva/câmbio: congelado por ordem do dono.
- Não mandar gerar arte nova sem dizer onde ela entra: já temos 35 artes + 16 do lote1 paradas.
- Não propor "refazer as telas do zero": 7 telas estão no ar e funcionando.

## PERGUNTAS (responda nesta ordem, com número)
1. **Estágio:** para o objetivo "jogo jogável ponta a ponta com 1 carro, 100% encaixado", em que
   % está e qual é a conta? Liste os 10 itens que faltam, cada um com horas e dono (frente:
   Interface, Sistemas, Arte, Foto, Som, QA).
2. **Ordem de execução:** uma sequência de 3 ondas (o que fazer primeiro, o que destrava o quê),
   com horas por onda e o que roda em paralelo. O critério é: o dono abre o jogo e vê o quê ao fim
   de cada onda.
3. **Modo história:** dê o schema de dados (fase/piloto/chefe/economia/superfície) em JSON, a
   ordem de implementação em 6 passos, e como plugar sem reescrever o que existe (hoje: 1 pista,
   402 m, resultado com telemetria). Diga também o mínimo viável de "história" que já parece
   história (quantas fases, quantos rivais, o que é falado).
4. **Personagens:** com 4 retratos 16:9 já gerados (instrutora, mecânico, 2 rivais), onde exatamente
   cada um entra na tela para não virar "card com foto". Dê o desenho de tela (bloco, tamanho em
   px, o que é texto e o que é imagem), o mínimo de movimento que dá vida sem virar vídeo caro, e
   o que NÃO fazer. Diga se precisa gerar mais arte ou se 4 bastam para a primeira versão.
5. **Loja e equipamentos:** desenhe a tela de loja/preparação que mostra os 6 slots e 18 peças com
   preço novo/usado e efeito medido, sem mentir número e sem virar tabela de planilha. Diga o
   copy de cada estado (peça instalada, dinheiro insuficiente, peça usada). E responda: foto de
   peça gerada por IA (bancada/oficina) ou ícone desenhado — qual dá mais resultado por hora?
6. **Cenários:** temos 4 cenários de clima em imagem e 8 contextos de história. Como casar arte
   gerada (imagem 2D) com cena 3D sem parecer colagem: skybox, plano de fundo em profundidade,
   vídeo em loop, ou pista 3D com a arte só nas telas? Escolha UM caminho e justifique com custo.
7. **Corte:** se a meta é "100% encaixado" nesta semana, o que sai do escopo? Lista do que
   abandonar sem dó, com o motivo em uma linha.
8. **Risco:** os 3 riscos que mais podem queimar tempo nas próximas 48 h, e o sinal medível de
   cada um (o número que avisa antes de virar problema).
