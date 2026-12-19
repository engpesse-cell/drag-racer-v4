# Pedido de parecer ao GPT — geração 3D das 3 frentes (ordem do dono, 21/11/26)

## Ordem literal do dono
"pois coloca a placa pra rodar nessa missão gerar as rodas baseadas nos dados das originais de todos os fabricantes e modelos que o jogo vai ter, as carrocerias e por último o 3d das peças da loja (escapes, turbinas, velas, etc etc etc...)"

Ordem de execução: (1) RODAS, (2) CARROCERIAS, (3) PEÇAS DA LOJA.

## O que já está medido (não é opinião, é número)
- Bancada three.js/web em produção: enginesoundsimulator.com (raiz = layout novo).
- Regra do projeto: **dado manda, malha obedece**. A malha é visual; a ficha (PCD, cubo, ET, largura, aro, massa, composto, mu, vida) é a fonte. O jogo NUNCA lê tamanho da malha.
- Pneu: sai de código (LatheGeometry, toro exato pela medida 295/35 R20). Custo GPU zero. Medido: 4.000 km de arrancada → condição 1,00→0,418; mu 1,324→1,172; vida 19.604 km (diant) / 4.598 km (tras) a R$ 0,891/km.
- Aro: hoje é provisório em código (barril + disco + cubo + 5 caixas de raio). Visual fraco. Nenhuma malha gerada.
- Catálogo de rodas tem 18 fichas: 9 aros de fábrica (Ferrari 458 8,5Jx20 ET46 e 10,5Jx20 ET58; Porsche 991 9Jx20 ET49 e 11Jx20 ET57; Corvette C5 8,5Jx17 ET56 e 9,5Jx18 ET56; BMW E36 7,5Jx17 ET41; Subaru GC8 7Jx16 ET55; Audi Ur-Quattro 8Jx15 ET25) + 4 aros de loja (forjado monobloco, fundido repintado, magnésio forjado, ferro estampado) + 5 carros com ficha de motor.
- O jogo tem **21 carros no catálogo** e só **5 têm ficha de roda real**. Faltam 16: civic, opala, vr6, mustang, busa (moto), shovel (moto), kohler, corsa16, entre outros.
- Compatibilidade medida: Ferrari + aro Porsche = furo 5x130 x 5x114,3 → sem adaptador não entra; com adaptador de 22 mm o ET cai de 58 para 35 → roda 23 mm para fora, raspa no para-lama.
- Carrocerias: 22 GLB reais em `models/` (ferrari-opt, corvette-opt, bmw-opt, audi-opt, corsa-b-final, ej22b-opt, 2jz-opt, drag-racer) + Impreza 22B feita à mão (loft de estações).
- Geração por placa (Hunyuan3D-2.1, A40): 17,9 s por malha, 306.104 faces; na Corvette a largura saiu **+55%** (2,99 m para 1,93 m) e a roda veio fundida na lataria.
- Verificador foto real x malha implementado (`verifica.py`, 222 linhas): L1 bbox x ficha oficial (sem foto), L2 silhueta (IoU + chamfer, busca de pose), L3 desvio por terço. Laudo Corvette: IoU 0,597, comprimento −0,28%, largura +9,36%, altura −8,17%, meio +89% → **nota 60,8 REPROVADO**. Discriminação: malha certa 60,8 x Ferrari errada 42,7.
- Peças de loja: 40 ícones FLUX já gerados (23 s cada) — imagem 1024x1024, NÃO malha. Peças: admissão, escape, turbo, velas, biela, cabeçote, coletor, intercooler, radiador, embreagem, câmbio, pneu, etc.
- Placa: A40 a US$ 0,59/h, 60 GB de disco de container, sem volume persistente. Saldo US$ 1,8859.

## O que eu quero de você (parecer curto, em português, direto)
1. **Rodas**: para 21 carros, o caminho certo é malha gerada por IA (imagem→3D) escalada pela ficha, malha paramétrica em código (lathe + raios por tabela), ou híbrido? Diga onde cada um quebra. Como garantir que o furo/PCD/ET da malha não brigue com a ficha? A malha precisa de furo de verdade ou o furo é só visual e a física lê a ficha?
2. Quantas malhas de aro precisam existir de fato para cobrir "todos os fabricantes e modelos"? Uma por desenho (9 de fábrica + N de loja) ou uma por desenho x largura (J) x aro (polegadas)? Onde está o corte que evita 200 malhas inúteis?
3. **Carrocerias**: dado o +55% de erro do Hunyuan e o laudo 60,8, o que fazer primeiro — gerar malha nova, consertar a escala, ou seguir o loft à mão? Qual a ordem de menor desperdício de GPU?
4. **Peças da loja**: 40 peças que aparecem pequenas na tela e no ícone da loja. Vale GPU para 3D delas agora ou é dinheiro jogado fora antes de rodas e carrocerias estarem certas? Se vale, qual o LOD/face budget por peça?
5. **Custo e lote**: com 18 s por malha, monte a fila da missão inteira em minutos de GPU e em dólar, e diga o que rodar primeiro para o dono ver resultado na tela hoje.
6. **O que eu não perguntei e você acha que vai me morder.**
