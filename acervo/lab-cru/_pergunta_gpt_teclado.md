Continuação do mesmo projeto (jogo web de arrancada, janela-alvo 678x322, hub em hub.js com
telas .hb-tela e itens .hb-bt).

O DONO DISSE EXATAMENTE ISTO:
"para jogos é mais legal texto clicável do que botões. No computador o jogador conseguir ir e vir,
selecionar tudo, jogar sem precisar usar o mouse — só com o teclado (a não ser que seja realmente
configuração específica que precisa do mouse). Pergunte as melhores boas práticas de designer de
jogo: interface, experiência, habilidades, telas, tudo, a função de cada uma, e aplica no projeto."

RESPONDA EM PORTUGUÊS, SEM INTRODUÇÃO, item por item:

1) O dono está certo? Texto clicável (lista de opções, texto-foco, cursor do jogo) vs botão com
   caixa. Em que casos cada um ganha, com exemplo de jogo real. Onde o botão AINDA é obrigatório
   mesmo em jogo no PC? Seja direto: concorda, discorda em parte, e por quê.

2) PADRÃO DE NAVEGAÇÃO SÓ-TECLADO para jogo de corrida no navegador. Defina a tabela de teclas
   completa e sem ambiguidade, incluindo conflito com o controle do carro:
   - qual tecla confirma, qual volta/cancela, qual pausa;
   - setas vs WASD: como não conflitar com acelerar/frear/volante;
   - ordem de foco, foco inicial ao abrir cada tela, foco ao fechar (volta para onde?);
   - anel de foco: como deve parecer (espessura, cor, offset) e por que não pode ser só cor;
   - tratamento de item desabilitado sem poder receber foco;
   - se o menu deve ter cursor de jogo (wrapper selection) em vez de Tab entre cada item.
   Cite o padrão de jogo (console/PC) que serve de referência e diga o que copiar.

3) FUNÇÃO DE CADA TELA (o que a tela existe para fazer, em 1 linha) e as 3 regras de design
   obrigatórias de cada uma: entrada/login, menu/hub, garagem, pré-corrida (staging), corrida/HUD,
   pausa, resultado/timeslip, loja de peças, ranking, perfil.

4) Numa janela de 678x322 (a do dono), o que muda no padrão de texto-clicável: quantos itens
   visíveis no máximo antes de virar rolagem, tamanho de linha, e como sinalizar que há mais
   itens abaixo SEM usar barra de rolagem (jogo não usa scrollbar).

5) LISTA DE ACEITE, em formato de checklist verificável por medição automática (Playwright), para
   provar que a navegação só-teclado funciona: o que medir, e o valor que reprova. Inclua:
   foco visível em 100% dos itens, 0 itens alcançáveis sem foco, Esc sempre volta, Enter sempre
   age, nenhum caminho até a corrida exigindo mouse.

6) Qual é o erro nº1 que programador comete ao fazer menu de jogo só-teclado? Um só, o pior.

Sem elogio, sem rodeio, cite jogo/padrão quando ajudar. Máximo 1.400 palavras.
