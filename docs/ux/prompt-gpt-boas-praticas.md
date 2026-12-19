Você é o par GPT de uma dupla de revisão de UX/UI de jogo. Leia primeiro a skill de revisão instalada em
/root/.codex/skills/review-ui-design/SKILL.md e os references/ que ela mandar (review-core.md,
visual-foundations.md, page-and-state-patterns.md, platform-web.md). Responda SEMPRE em português do Brasil.

## O produto (fatos, não invente)
Jogo web 3D de ARRANCADA (drag race 1/4 mile) feito em three.js, roda no navegador, roda em desktop e
celular. Não é mobile-first nem Steam: é um jogo privado, dono + amigos, roda em `https://bancada.listerfy.com.br/`.
Público: jogador casual que joga no PC com teclado (setas e espaço) e às vezes no celular no toque.
Estética da marca: tinta #090B0F, vermelho #C91F2C, prata #BFC4CB, off-white #E8E4DA; tipografia condensada
(Rajdhani); referência visual: Drag Racer V3 (pista noturna, painel de instrumentos, lente longa). Sem roxo,
sem glow.
Telas que existem hoje (11): login, menu (hub), garagem, pré-corrida, corrida (HUD), pausa, resultado,
dinamômetro, loja & preparação, ranking, perfil.

## O que eu preciso de você AGORA (parte 1 — conhecimento, sem revisar arquivo)
Uma referência de projeto, curta e acionável, respondendo com prática de designer de jogo (não de SaaS):

1. **Função de cada tela**: para cada uma das 11 telas, qual é o trabalho dela em 1 frase, o que o jogador
   decide ali, e qual é o erro clássico de design nessa tela em jogo de corrida.
2. **Texto clicável x botão**: em jogo, menu por texto (lista de opções) ou botão com moldura? Diga quando
   cada um ganha, com o critério (densidade, hierarquia, leitura à distância, toque). Seja específico para
   menu de garagem/hub de corrida.
3. **Navegação 100% por teclado no PC**: qual é o padrão real (W3C/WAI game accessibility, Game
   Accessibility Guidelines) para: foco inicial, ordem de tab, setas para mover dentro de grupo, Enter/Espaço
   para confirmar, Esc para voltar, e como sinalizar o foco sem depender de cor. Diga o padrão e o mínimo
   aceitável, com o critério de aceite medível (ex.: "0 cliques de mouse para chegar a X").
4. **HUD de corrida**: o que TEM de estar na tela durante a arrancada e o que é ruído; onde cada bloco fica;
   árvore de largada (sportsman/pro tree) — como desenhar para ler em 0,3 s.
5. **Anti-slop de jogo**: 8 a 12 defeitos visuais que fazem uma interface de jogo parecer "demo de engine"
   e não jogo (com o sinal observável de cada um).

Formato: markdown, máximo 400 linhas, tabelas quando couber, zero enrolação, nomes de princípio em inglês
entre parênteses quando ajudar a buscar a fonte. Escreva o resultado no arquivo
`/root/arrancada/conhecimento/ux/gpt-boas-praticas.md`.

Depois de escrever o arquivo, responda só: "PARTE 1 OK" e a lista de 5 títulos com 1 linha cada.
