# 100 características que entregam "feito por IA / vibe coding" — e como um jogo top se comporta

Fonte: guias escritos por gente da área (illos.dev "AI slop website checklist"; paralect.com "21 patterns";
sahilkargutkar "detecting-ai-slop"; foundey.com "how to tell if a design is AI generated"; wildsite.substack
"what makes something look like AI slop"; zstvns/design-skills "ai-slop"; yetone/kill-ai-slop).
Regra-mãe das fontes: **o que entrega não é cor bonita, é falta de decisão** — a mesma página usando
cinco valores onde precisava de dois.

Uso: cada item é uma pergunta com resposta sim/não. Sim = cai no tell (score +1). O alvo não é 0 absoluto,
é nenhum tell de categoria alta e nenhum acúmulo (4+ na mesma categoria = "gerado e enviado sem revisão").

## A. Consistência de escala (categoria de maior peso — vale 20)
1. Mais de 3 valores de border-radius na interface toda.
2. Radius de botão diferente do radius de card/painel sem regra por tamanho.
3. Escala de espaçamento sem lei (3,5,7,9,11,13,18,22… em vez de 4/8/16/24/32/48).
4. Mais de 8 tamanhos de fonte no produto.
5. Fonte crescendo por seção sem sistema (cada tela com um tamanho).
6. Mais de 2 famílias tipográficas (texto + 1 de rótulo).
7. Sombra em uns cards e não em outros.
8. Mais de uma regra de sombra (uma suave aqui, uma dura ali, sem significado).
9. Peso de fonte escolhido no olho por elemento (400/500/600/700 misturados).
10. Letter-spacing diferente em elementos do mesmo tipo.
11. Opacidade de texto cinza variando sem escala (0.55, 0.6, 0.62, 0.7).
12. Ícones de bibliotecas diferentes (stroke e peso misturados).
13. Bordas de 1px em uns blocos e 2px em outros sem função.
14. Alinhamento de margem diferente entre telas irmãs.
15. Tudo com o mesmo peso visual: nada lidera a tela.
16. Densidade muda de tela para tela sem motivo (uma apertada, outra arejada).
17. Cantos arredondados em uns elementos e retos em outros do mesmo grupo.
18. Espaçamento interno de botão diferente do interno de pílula do mesmo grupo.
19. Estado de hover com estilos diferentes para botões equivalentes.
20. Transição com tempo diferente para ações equivalentes.

## B. Layout e composição (12)
21. Hero centralizado com headline + 2 botões e nada mais acima da dobra.
22. Grade de 3 cards com ícone em quadrado tintado, repetida em toda seção.
23. Bento grid de cards arredondados como layout padrão.
24. Eyebrow (rótulo maiúsculo pequeno) acima de todo título.
25. Título de seção sempre do mesmo tamanho e peso.
26. Blob/blob-gradiente decorativo atrás de conteúdo.
27. Divisor ondulado (wavy SVG) entre seções.
28. Rede de partículas/pontos ligados como "fundo tech".
29. Mockup de laptop/celular girado como única prova do produto.
30. Faixa "trusted by" com logos em cinza, todos da mesma altura.
31. Tudo em caixa (borda em toda seção e em todo item dentro da seção).
32. Lista de 3 adjetivos unidos por ponto (Rápido · Seguro · Simples).

## C. Cor (10)
33. Gradiente roxo→azul (ou roxo→rosa) em hero, botão ou superfície grande.
34. Texto com gradiente nas palavras-chave.
35. Cor usada como decoração, não como significado.
36. Verde de "LIVE"/"online" em coisa que não está ao vivo.
37. Cada badge com uma cor diferente e nenhuma legenda.
38. Faixa colorida na lateral de todo card.
39. Mais de uma cor de acento competindo pela ação principal.
40. Glow/neon colorido em vários elementos ao mesmo tempo.
41. Contraste abaixo do legível em texto secundário (cinza sobre cinza).
42. Cor de perigo igual à cor de destaque.

## D. Tipografia e texto na tela (10)
43. Inter (ou Geist/Helvetica) por padrão, sem decisão nenhuma por trás.
44. Fonte "da moda" como muleta (Space Grotesk, Fraunces, Instrument Serif, Satoshi, Clash).
45. Serifada de título + sans de corpo porque "fica premium".
46. Uma palavra em itálico colorido no meio do título.
47. Monoespaçada em rótulo/entrada de coisa que não é técnica.
48. CAIXA ALTA em tudo (rótulos, botões, títulos).
49. Números não tabulares em cronômetro/placar (dígito dançando).
50. Unidade separada e inconsistente (km/h, kmh, KM/H na mesma tela).
51. Texto placeholder visível (Lorem, "Texto aqui", "Título do card").
52. Nome de exemplo genérico (Acme, João Silva, Carro 1).

## E. Copy (10)
53. Headline que serviria para qualquer concorrente sem trocar palavra.
54. Verbo de hype (unleash, supercharge, elevate, unlock) traduzido para "libere todo o potencial".
55. "Plataforma tudo-em-um", "solução completa", "experiência única".
56. Promessa sem número (rápido, potente, incrível) onde cabia medir.
57. Emoji no meio do texto ou como ícone de navegação.
58. Foguete, faísca, troféu, chama ao lado de cada item.
59. Lista de features com os mesmos 3 benefícios em ordem diferente.
60. Microcopy vaga de erro ("Algo deu errado").
61. Falta de estado vazio (tela em branco quando não há dado).
62. Instrução que culpa o usuário ("você precisa habilitar…").

## F. Motion (8)
63. `transition: all .3s ease` em todo elemento interativo.
64. Animação em tudo ao mesmo tempo (nada fica parado).
65. Entrada com fade+slide de 20px em todo bloco, igual em tudo.
66. Hover que muda 3 propriedades de uma vez.
67. Loop infinito decorativo competindo com a informação.
68. Scroll revelando cada seção com o mesmo efeito.
69. Animação sem massa: UI que "desliza" quando o real pesa.
70. Nada acontece no clique (sem feedback de toque).

## G. Imagem e arte (8)
71. Conjunto de imagens de estilos diferentes na mesma tela (3D + flat + foto).
72. Ilustração isométrica de laptop/foguete/escritório como hero.
73. Foto de banco genérica (aperto de mão, equipe rindo do nada).
74. Render 3D sem sombra coerente com a cena.
75. Textura de fundo decorativa sem relação com o produto.
76. Ícone desenhado em estilo diferente do resto.
77. Imagem esticada/deformada para preencher espaço.
78. Sem alt/legenda que diga o que a imagem é.

## H. Cara de app montado (10)
79. Componente default de biblioteca (card do shadcn/Tailwind) sem ajuste.
80. Badge "NEW/BETA/AI" por cima do título.
81. Tela com 5 blocos competindo (card de métrica, insight, dica do dia, checklist, novidades).
82. Ação principal não é óbvia em 2 segundos.
83. Dois botões primários na mesma tela.
84. Menu com item sem função (Configurações que não abre).
85. Modo escuro com preto puro + branco puro (sem camada de tinta).
86. Modal dentro de modal, ou painel em cima de painel.
87. Scroll horizontal acidental no celular.
88. Zoom desabilitado no mobile como solução de layout.

## I. Código que entrega (10)
89. `<title>` default do framework ("Vite + React", "Document").
90. Sem `lang` no `<html>`.
91. CSS inline espalhado por style="" no corpo.
92. Nome de variável/classe genérico (container, wrapper, box2, div1).
93. Comentário explicando o óbvio e nenhum explicando o porquê.
94. Dependência gigante para efeito trivial.
95. Sem estados de loading: spinner infinito ou tela branca.
96. Erro silencioso (catch vazio) — quebra sem avisar.
97. Só o caminho feliz foi feito (sem offline, sem sem-saldo, sem sem-som).
98. Números mágicos no código (width: 437px, 1.35 de fator).
99. Assets com nome de hash/print (img_2024_final2.png, c5_v5.glb).
100. Sem versão visível: você não sabe qual build está no ar.

## J. Jogo especificamente (o que os guias de site não cobrem)
101. HUD com fonte de painel de carro de verdade (não uma sans qualquer em caixa alta).
102. Cenário com escala errada (carro flutuando, sombra no lugar errado).
103. Câmera sem peso (corte seco onde o real tem amortecimento).
104. Áudio de motor que não acompanha o giro medido.
105. Placar/cronômetro com dígitos instáveis (largura mudando a cada número).
106. Feedback de impacto sem som, sem tremer, sem partícula.
107. Menu de jogo com cara de landing page de SaaS.
108. Ausência de "juice": nada responde ao toque com peso, cor ou som.
109. Câmera/luz plana: sem contraluz, sem profundidade, tudo iluminado igual.
110. Nenhum estado de derrota/virada (só o caminho em que o jogador ganha).

## Como usar no nosso jogo (ARRANCADA)
Auditar nesta ordem: A (escala) → J (jogo) → I (código) → C/D/E (cor, tipo, copy) → F/G/H.
Cada correção é medida: antes/depois com o número (quantos raios, quantos tamanhos, quantos espaçamentos).
Nunca "refazer o visual" de uma vez: uma família de valores por rodada, publicando e provando no link raiz.
