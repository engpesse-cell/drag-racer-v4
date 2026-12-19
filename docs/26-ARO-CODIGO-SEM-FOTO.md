# 26 — ARO SÓ COM CÓDIGO, SEM FOTO E SEM PLACA

Medido em 21/11/26, 23:40 (Brasília). Fonte: `pecas/aro-malha.js`, `pecas/teste_aro.js`,
QA visual em `https://bancada.listerfy.com.br/_qa_aros.html`.

## A pergunta do dono
"Você consegue reproduzir exatamente o formato característico de uma roda marcante de um
modelo específico só com código, sem usar foto?"

## A resposta, em duas metades
1. **A geometria do desenho — sim.** Contagem de raios, largura no cubo e no talão,
   espessura, concavidade (dish), torção e duplo/par. São 6 números por desenho, mais a ficha
   de montagem (aro, largura J, ET, PCD, furos, cubo). Nada de foto, nada de GPU.
2. **A superfície esculturada e a assinatura da marca — não.** Filete orgânico de forjado,
   chanfro usinado, rebaixo de logo: isso é malha de escultura, vem de foto/scan ou de CAD do
   fabricante. Com números só, o código entrega a família certa, não a peça exata.

Regra que fica: **sem ficha, "exatamente" não existe.** O dado (ficha/catálogo) é o que
transforma "uma roda de 6 raios" em "esta roda".

## Prova: 6 aros, 6 fichas, uma página
`_qa_aros.html` monta TE37 (6 retos, face plana), RPF1 (5 pares finos), Fuchs (5 pétalas,
dish fundo), BBS RS (malha 20), turbina 12 e 3 raios largos — todos saindo do mesmo gerador,
só mudando os 6 números. 38.040 triângulos, 672 KB, zero foto, zero placa.

## Dois defeitos que a prova expôs (e o conserto)
1. **Face fechada = tampão liso.** O gerador desenhava um anel cheio atrás dos raios
   (`perfilTras`, de `rb` até `R-0,030`). Isso fechava as janelas entre raios e todo aro
   lia como disco. Correção: esse anel agora só entra com `des.fechado` (roda de disco/
   caminhão). Roda raiada é vazada e mostra o disco de freio, como na vida real.
2. **8 mm mais largo que a ficha.** O perfil do barril punha o lábio em `±(W/2+4 mm)`, então
   a malha saía 223,9 mm contra 215,9 mm da ficha (Ferrari 458, dianteiro). Correção:
   `h = W/2 − 4 mm`, o topo do lábio cai exatamente em `±W/2` — paquímetro na borda mede a
   ficha. Antes: **0 de 13** fichas batendo. Depois: **13 de 13**.

## Peso
672 KB e 38 mil triângulos para 6 aros é caro para web. Antes de entrar no jogo: baixar `SEG`
por raio, soldar vértices e gerar LOD (aro de longe com 8 segmentos).

## Addendum 21/11 00:05 — o dono derrubou a rota sem foto

Frase do dono: *"nenhum desses aros ai que voce fez se parece com um aro de carro de verdade...
tem que usar as fotos de referencia... pesquisa pelo modelo do carro + original rims"*.

Ele esta certo. O gerador antigo (`aro-malha.js`) faz raio = tubo retangular afunilado. Isso
nunca vira roda de carro. Rota nova, com foto na frente do processo:

1. **Referencia**: Commons (licenca livre). Busca "modelo + wheel/rim", baixar 1280-1920 px.
   Ex.: `Ferrari_458_Italia_Wheel.jpg` 4745x3169.
2. **Leitura da foto**: contar raios, onde afurca, abertura das pontas, largura do cubo, janelas,
   degraus do labio. Vira NUMERO, nao adjetivo.
3. **Malha**: `pecas/aro-real.js` — `lamina()` (raio = lamina com bisel, centro em linha reta
   entre dois pontos polares, afunda em curva `curv`) + `barril()` + `cubo()`.
4. **Conferencia**: malha tem de fechar com a ficha. `teste_aro_real.js`: 18" 8.5J -> Diam
   **457,2 mm** e largura **215,9 mm**, exatos; 10.136 triangulos; zero NaN.

Desenho `f458` (5 raios que afurcam em 10 pontas): tronco do cubo ate 0,55R, duas laminas de
0,53R ate o talao abrindo +-7,7 graus, cubo r=68 mm, labio fino.

O que AINDA nao bate com a foto: aresta da lamina precisa de bisel mais vivo, falta o degrau
usinado na face do raio, labio mais fino. O "V" ja existe; o acabamento ainda e' grosso.

Regra que fica: **sem foto de referencia nao se modela roda iconica.** Codigo e' o meio; a foto
e' a fonte do desenho.
