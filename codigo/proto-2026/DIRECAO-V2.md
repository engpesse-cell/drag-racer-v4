# ARRANCADA · Direção de arte V2

A foto ocupa o navegador. A interface usa o espaço como uma capa de corrida, com o título cortando o quadro de um lado e os destinos do outro. A aproximação visual toma de NFS a noite, o asfalto molhado, a fumaça, o reflexo vermelho, a vinheta e os títulos inclinados. De Gran Turismo vêm o arco de leitura, as réguas, os números monoespaçados, a oficina comparativa e o timing board. Marca, ícones e composição são do ARRANCADA.

## Telas e materiais

- **Login e menu.** Foto full-bleed. Seis destinos numerados com uma barra de seleção de 4 px, além das entradas de História e Online. Carro atual e carteira ficam no pé da capa. No navegador maximizado, a imagem continua atrás do cabeçalho e da faixa de comandos.
- **Garagem.** Spotlight, piso com reflexo e quatro colunas para potência, torque, massa e tração. As setas trocam de carro com a máscara diagonal de 160 ms. O Z06 usa uma projeção lateral em SVG do modelo `models/corvette-opt.glb`. Os outros sete modelos com corpo preservam os recortes das prévias reais de vitrine disponíveis, que estão em três quartos. As massas vêm de `carros/*.js`. Os carros sem imagem ficam com o ambiente vazio.
- **Pré-corrida.** Foto de largada e disputa tipográfica. A seleção de distância fica junto do comando de largada.
- **Preparação.** Slots na coluna vertical. A peça fica ao centro com preços nova e usada em chanfros. As barras e o delta usam pares numéricos publicados e de mesma unidade. Efeitos compostos, como séries de relações, permanecem legíveis em texto. Campos ausentes ficam em «—».
- **Resultado.** Veredito inclinado sobre a pista e timing board com 60 ft, 330 ft, 1/8, ET e terminal. Δ é Você menos Rival por coluna, com base em duas leituras válidas. A margem da corrida continua vindo de `dif`, separada da diferença entre ETs. Parte da fita de demo alimenta as parciais demonstrativas. Prêmio e saldo ficam no chanfro lateral.
- **História.** Letterbox de 8% do palco útil, retrato único com saturação reduzida, fala em 21 px e trilha de três traços para apresentação, convite e duelo.
- **Ranking, perfil e dinamômetro.** A mesma gramática de título, foto e instrumentos, com tabelas e curvas onde existem dados publicados.
- **Online e sala.** Lobby com lista técnica paginada, entrada por código e atualização. A sala posiciona piloto e adversário em lados equivalentes, mostra preparo quando informado, pronto, ping, distância e sincronismo.

As fotos legadas `tela-*`, os cenários ilustrados, o carro vetorial no visor, a régua horizontal de giro e os painéis retangulares em volta dos instrumentos saíram. A imagem de corrida usa a pista vazia. Na Rodada 6, a faixa inferior do hero saiu para limpar a leitura da pista. O rival tem duas lanternas, réguas de posição e gap assinado, sem carro desenhado.

## HUD

| Posição | Rua · padrão | Pista |
| --- | --- | --- |
| Topo | Tempo à esquerda e percurso à direita, com acento vermelho no cronômetro | Mesma posição, acabamento em aço |
| Esquerda | Árvore em coluna sobre a foto, reação ao lado | Mesma árvore sincronizada, rótulos retos |
| Direita | Identidade do rival, gap e réguas sobre a foto | Leituras iguais, independentes de iluminação da pista |
| Base | Arco de 240°, ponteiro, cursor de troca, redline hachurado e dez LEDs sobre a cena | Mesmos instrumentos em faixa inferior opaca |
| Dentro do arco | km/h em mono de 64–96 px, marcha no chanfro adjacente | Mesma escala, marcha em chanfro com aço |
| Direita inferior | Nitro vertical, pedal e temperatura | Mesmas leituras, na faixa técnica |

A barra de nitro indica acionamento. O contrato atual fornece o comando, sem nível de reservatório, então a interface não desenha uma quantidade. Sem RPM e configuração, os marcadores de giro ficam sem leitura. `V` e o botão do HUD alternam a apresentação sem reiniciar a passada, e a escolha fica no armazenamento local. O quadro da corrida se estende atrás das bordas de comando. O botão Tela cheia solicita fullscreen para `#jogo` e retorna ao modo normal com o mesmo botão. Uma negativa do navegador conserva o palco.

A máscara de entrada dura 160 ms, o deslocamento curto de velocidade e marcha dura 110 ms, e dois traços cruzam o resultado em 220 ms. Movimento reduzido desativa máscara, rolagem, rastros e pisca dos LEDs.

## Controles

| Tecla | Ação |
| --- | --- |
| Tab / Shift+Tab | Avançar ou voltar no foco |
| Setas | Percorrer menu, slots e lista de salas. Na garagem, esquerda e direita trocam o carro. Na história, direita avança a fala. |
| Enter | Confirmar a ação focada |
| Esc | Voltar, sair da sala ou fechar Controles |
| H / G / P | História / Garagem / Pista |
| L / R / E / O | Preparação / Ranking / Perfil / Online |
| F | Alternar tela cheia |
| V | Alternar Rua e Pista durante a corrida |
| Espaço / ↑ / ↓ / N | Pedal / subir marcha / reduzir marcha / nitro durante a corrida |
| P na corrida | Pausa |
| ? | Abrir ou fechar Controles |
| I | Inspeção |

As ações usam foco visível, botões nativos e os mesmos caminhos de mouse e toque. Em um campo de texto, as letras de atalho ficam disponíveis para digitação.

## Multiplayer e costura

`?tela=online` e `?tela=sala` completam as 13 rotas. O protocolo adiciona `ARRANCADA_UI.multiplayer(dados)` e as ações `criarSala()`, `entrarSala(codigo)`, `pronto(bool)` e `revanche()`. Atualizar reaproveita `trocarTela('online')`. O servidor publica a sala e seu estado, a árvore compartilhada, os snapshots e o resultado. A contagem 3–2–1 é a indicação local que começa ao receber o estado `contagem`. A transição de corrida e o verde continuam regidos pelo motor.

A shape do snapshot e o objeto de resultado permanecem os originais. Preparações podem ser publicadas como texto opcional em `eu.preparacao` e `rival.preparacao`. A tela de resultado aceita `tela('corrida', { parciais })` antes de `resultado(obj)`. `parciais` pode carregar `voce` e `rival` com `ft60`, `ft330`, `oitavo` em segundos e `terminal` em km/h. A revanche mantém o jogador no resultado enquanto falta aceite. O lobby fica acessível durante a espera.

O demo oferece a sala `RUA402`, cria uma sala local `BOX402`, simula o rival pronto em 2 s, publica a contagem e roda a fita com os dois tempos. A revanche é aceita pelo rival da fita e volta à sala. O servidor pode substituir esse fluxo com `DEMO = false` em `demo.js`.

## Verificação

A suíte local de DOM abriu as 13 rotas, verificou recursos locais e percorreu largada, árvore, marcha, vitória, operação com demo desligado, alternância e persistência do HUD, criação de sala, sincronismo, chegada multiplayer, revanche e código. A verificação visual do navegador a 678 × 322, 1280 × 720, 1920 × 1080 e no celular depende da execução em uma máquina com acesso ao navegador. O ambiente desta sessão bloqueou o socket HTTP local e o Chromium, então as medidas de pixels, overflow, console real e os prints completos ficaram pendentes.

## Rodada 6

- Enter e Espaço em botão focado passam por um único tratador e usam a mesma ação do clique. Pedal e nitro mantêm o comando pressionado até a soltura da tecla. Com foco fora de um botão, Espaço continua sendo o atalho do pedal durante a corrida.
- A sala de espera é um duelo em colunas de altura integral, com divisória de 1 px, VS no eixo central, carros no rodapé e contagem 3–2–1 sobreposta. O lobby ganhou detalhe de sala com botão Entrar na sala. O demo mostra seis salas. Na janela compacta, são três por página para manter os comandos visíveis.
- A partir dos prints da rodada anterior em 1920 × 1080, o showroom passou a usar fundo escuro, luz de recorte, sombra de contato, reflexo sutil no Corvette e recortes menores. A legenda «Corpo 3D» continua junto da vitrine. Retirei o recorte escuro da borda inferior do visor e mantive a pista e as lanternas do rival.
- A loja põe a comparação em grafite a 96% sobre uma garagem vazia. O título identifica a peça atual, e o seletor «Trocar de peça» lista as demais.
- Em 678 × 322, o arco usa 128 px de altura, cerca de 15% menor. Troca e Corte ficam no eixo do arco, com a marcha deslocada para a direita e acima desses rótulos. Os sete comandos da corrida ficam em uma linha. O painel de Controles conserva as legendas de teclas.

### Roteiro de teclado para repetir no navegador

Use o demo e um perfil novo, com a carteira inicial de R$ 3.000.

| Tela | Teclas e foco | Resultado esperado |
| --- | --- | --- |
| `?tela=corrida` | Tab até **Armar**. Enter. Aguarde o verde e use Espaço e ↑. | A árvore sai de apagada e inicia uma única largada. O foco vai ao pedal, que aciona e solta com Espaço. A passada fecha em Resultado. |
| `?tela=loja` | Tab até **Acessório**, Enter. Tab até a seta da próxima peça e Espaço. Tab até **Comprar**, Enter. | O título mostra o indicador de 15 LEDs uma vez. A compra da peça nova conclui e a carteira passa de R$ 3.000 a R$ 1.550. |
| `?tela=online` | Tab até uma sala ou use ↑/↓ na lista. Enter leva o foco a **Entrar na sala**. Enter confirma. | O detalhe segue a seleção e a sala abre com o código e a distância corretos. |
| `?tela=sala` | Tab até **Pronto** e Enter. | O estado muda para Pronto. Quando o rival confirma, o centro mostra 3, 2 e 1 e abre a corrida sincronizada. |
| `?tela=resultado` | Tab até **Revanche** e Enter. | No solo, abre a pré-corrida. Em multiplayer, o pedido aparece como «Revanche aguardando o rival» e mantém disponível a saída para o lobby. |

A suíte de DOM percorreu a ordem de foco e disparou Enter e Espaço no tratador real. Passaram os fluxos da tabela, a contagem, as 13 rotas e a integração com o demo desligado. O sandbox bloqueou o servidor HTTP e a inicialização do Chromium. As medições das 52 combinações e a inspeção dos prints desta rodada ficaram pendentes em navegador real.

## Rodada 7

O restauro ficou restrito ao CSS de Corrida, Menu e Resultado. A corrida voltou a ocupar a altura do `main`, com foto e véu no visor. O cronômetro e as posições ocupam o topo, a árvore fica à esquerda e os instrumentos ficam acima da barra de controles. O menu voltou à coluna de seis destinos à direita. O timing board usa seis colunas iguais e alinha o cabeçalho às linhas Você, Rival e Δ.

Seletores base repostos

- **Corrida** — `.corrida`, `.visor`, `#cena`, `.cronoboard`, `.arvore`, `.posicoes`, `.faixas`, `.instrumentos`, `.giro`, `.mostrador`, `.velocidade`, `.marcha`, `.auxiliares` e `.controles`.
- **Menu** — `.menu`, `.capa`, `.chamada-apoio`, `.historia-atalho`, `.rail`, seus itens numerados e `.capa-base`.
- **Resultado** — `.chegada`, `.placar-topo`, `.premiacao`, `.margem` e `.timing`, com regras de cabeçalho, células e delta.

Saída dos greps e da contagem de bytes

```text
.corrida{ 2
.visor{ 1
.mostrador{ 1
.faixas{ 1
.rail{ 3
.timing{ 1
23556 estilo.css
```

O script de CSS confirmou que as regras de posicionamento e alinhamento estão no bloco base. A suíte de DOM abre as 13 rotas e testa Enter em Armar, a árvore até o verde e a passagem ao resultado. A verificação de geometria em navegador real ficou pendente porque o sandbox bloqueou o servidor HTTP local.

## Rodada 8

O ajuste roda apenas até 700 px de largura e 360 px de altura. Em 678 × 322, o cabeçalho de 36 px e o rodapé de 33 px deixam 253 px de palco com a inspeção fechada.

- **Garagem** — uma linha dividida em duas colunas, 36% para a vitrine e 64% para a ficha, com 12 px de separação. O Corvette tem limite de 100 px ou 40% da altura da vitrine, prevalecendo o menor. Os outros recortes têm largura máxima de 350 px na imagem de origem, o que limita a área visível do carro a aproximadamente 87 px de altura. O título usa 30 px com entrelinha de 0,88, os números da ficha têm uma linha de 30 px, e seletor e ação mantêm alvos de 32 px.
- **Corrida** — o arco mantém 128 px e a barra de controles mantém 32 px. A leitura de RPM fica à esquerda do arco, a 62% da altura do instrumento. O status fica 2 px acima da barra. Com a inspeção aberta, a posição desconta os 13,2 px de sua linha.

O grep confirmou a regra base da corrida e a media query compacta. A contagem foi de 25.991 bytes em `estilo.css`. A suíte de DOM passou nas 13 rotas e no fluxo de corrida por teclado. As medidas de posição acima são do CSS e ainda não foram medidas em Chromium nesta rodada.

## Rodada 9

A carreira adapta a sequência concessionária → garagem → preparação → corrida das referências do Drag Racer V3. A vitrine separa classe, oferta e ficha. A garagem dá acesso direto a Comprar, Trocar, Personalizar, Desempenho e Correr. A direção NFS+GT do ARRANCADA continua nas fotos, chanfros, instrumentos e timing board. A interface, as ilustrações, os logotipos, a publicidade e o jukebox do jogo de referência ficaram fora da adaptação. [Drag Racer 3 no Newgrounds](https://www.newgrounds.com/portal/view/160660)

### Fluxo e rotas

- Entrada → Modo → Carreira → Garagem vazia → Concessionária → Compra → Garagem.
- Garagem → Setup → Staging → Árvore → Corrida → Resultado → Garagem ou Próximo rival.
- Arcade → Concessionária → Escolha livre → Setup → Staging → Corrida. Arcade não altera carteira, REP ou nível da carreira.
- As 17 rotas são `login`, `modo`, `dealer`, `garagem`, `pre`, `staging`, `corrida`, `resultado`, `loja`, `ranking`, `perfil`, `dino`, `historia`, `online`, `sala`, `menu` e `personalizar`. As duas últimas completam a lista de 15 nomes do pedido e mantêm menu e personalização acessíveis diretamente.
- Os modelos sem imagem disponível usam uma silhueta genérica identificada. Civic e VR6 usam esse recurso. As quatro cores afetam a prévia. Rebaixamento e aero aparecem como indisponíveis.

### Economia

| Classe | Potência | REP mínimo | Faixa de preço | Ofertas do demo |
| --- | ---: | ---: | ---: | --- |
| C | Até 250 cv | 0 | R$ 12.000–28.000 | Civic Si R$ 12.000 e Golf VR6 R$ 28.000 |
| S | 251–450 cv | 40 | R$ 45.000–90.000 | Impreza 22B R$ 45.000 |
| R | 451+ cv | 120 | R$ 150.000–320.000 | Corvette Z06 R$ 150.000 e Ferrari 458 R$ 320.000 |

| Dificuldade | Prêmio base | REP na vitória | REP na derrota |
| --- | ---: | ---: | ---: |
| Fácil | R$ 800 | 1 | 0 |
| Médio | R$ 2.000 | 3 | 0 |
| Difícil | R$ 4.500 | 5 | 0 |

A carteira inicial é de R$ 15.000. O nível é `1 + floor(REP / 10)`. A primeira vitória competitiva da fase soma R$ 5.000 ao prêmio base. Depois ela rende 25% do prêmio base. Treino concede REP e não movimenta dinheiro. Aposta debita R$ 100–5.000 na largada e devolve o dobro da entrada na vitória, separado do cálculo do prêmio base. Documento transfere o carro do rival na vitória e retira o carro utilizado na derrota. O demo salva a carreira desta rodada em uma chave própria e preserva os dados antigos da demonstração. A mesma fita roda nas três dificuldades do demo.

### Teclado e contrato

Tab e Enter percorrem a compra e confirmam as ações. Na faixa, segure Espaço para o burnout, solte e pressione → duas vezes para ligar as duas lâmpadas. Avanço longo possibilita passar da faixa e voltar à marca inicial. Use `~` (Backquote) para voltar, inclusive em tela cheia. Esc continua disponível, com o comportamento de fullscreen do navegador. O painel `?` mostra as duas teclas.

A UI recebe concessionária, garagem e staging pelos métodos acrescentados a `ARRANCADA_UI`. Também lê `snapshot.staging` na tela da faixa. Posição é normalizada de 0 a 1 e aderência pode vir como leitura única ou par antes/depois. O staging usa a leitura recebida para as duas luzes, fumaça e barra. O demo simula as leituras e o motor continua responsável pelo estado real. `arrancada:modo` e `arrancada:setup` anunciam a escolha de modo e o contexto da prova; as assinaturas das ações anteriores seguem iguais. O resultado aceita os novos campos `premio`, `rep`, `nivel` e `tipo`. O catálogo de rivais pode chegar por `tela('pre', { rivais })`.

### Prova

Os testes de DOM abriram as 17 rotas com a flag ligada e desligada, conferiram os recursos locais e percorreram o fluxo de teclado da entrada à garagem após a vitória. A passagem verificada comprou o Civic por R$ 12.000, aqueceu o pneu a 62 °C, passou pelas duas luzes, recebeu R$ 6.000 incluindo o retorno da aposta e fechou com REP 1 e R$ 8.900. A suíte cobriu Arcade, integração externa e os estados de treino, repetição e documento. A medição visual de overflow e o console real em 678 × 322 e 1600 × 900 ficaram pendentes porque o sandbox bloqueou o servidor local e a inicialização do Chromium.

## Rodada 10

A concessionária e a garagem usam a lista de fabricantes do Layout A. O setup usa o mesmo componente para adversários, com nível e prêmio. O palco mostra a seleção imediatamente. O foco da lista usa ↑/↓, Home, End e prefixos de nomes digitados. Tab e Shift+Tab alcançam os filtros, amostras e ações. Em 678 × 322 a rolagem fica dentro da lista.

### Vitrine

| ID | Carro | Fabricante | Categoria | Classe | cv | N·m | kg | Tração | Marchas · final | Preço |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | --- | ---: |
| civic | Honda Civic Si | Honda | Popular | C | 176 | 174 | 1.180 | FWD | 5 · 4,40 | R$ 12.000 |
| vr6 | Golf VR6 2.8 | Volkswagen | Popular | C | 217 | 327 | 1.290 | FWD | 5 · 3,94 | R$ 16.000 |
| opala | Chevrolet Opala 3.8 | Chevrolet | Popular | C | 207 | 312 | 1.390 | RWD | 4 · 3,54 | R$ 20.000 |

| Chefes · fase final | Categoria | Classe | Potência |
| --- | --- | --- | ---: |
| Ferrari 458 Italia | Super | R | 570 cv |
| Corvette Z06 | Super | R | 505 cv |
| Lexus LFA | Super | R | 560 cv |
| Nissan GT-R R35 | Super | R | 570 cv |
| Dodge Hellcat | Super | R | 717 cv |

Os chefes têm ficha e cadeado. Só os três populares são ofertas da carreira. Com R$ 15.000, o Civic deixa R$ 3.000 em caixa, faltam R$ 1.000 para o Golf e R$ 5.000 para o Opala. O palco reaproveita as imagens locais disponíveis e usa silhuetas de perfil para os carros sem imagem própria.

### Preparação

Cada slot tem uma opção original gratuita, Stage 0 e REP 0, e um upgrade. O acessório é MVP nas duas opções. Os valores de potência dos comandos são alvos. Relações de marcha, capacidade e aderência são configurações do protótipo. Pneu e embreagem exibem Δcv = 0 e identificam as medições de 60 pés e patinagem ainda indisponíveis.

| Slot · upgrade | Stage | REP mínimo | Civic | Golf | Opala |
| --- | --- | ---: | --- | --- | --- |
| Pneu · slick | 2 | 300 | R$ 3.600 | R$ 3.900 | R$ 3.400 |
| Motor · comando | 2 | 900 | R$ 3.200 · 176 → 196 cv | R$ 4.100 · 217 → 238 cv | R$ 3.800 · 207 → 232 cv |
| Diferencial · final curto | 2 | 900 | R$ 2.400 · 4,70 | R$ 2.800 · 4,10 | R$ 2.600 · 3,90 |
| Câmbio · relações curtas | 2 | 900 | R$ 4.500 | R$ 5.200 | R$ 4.900 |
| Embreagem · reforçada | 2 | 900 | R$ 1.800 | R$ 2.100 | R$ 1.950 |
| Acessório · shift light | MVP | 0 | R$ 1.450 | R$ 1.450 | R$ 1.450 |

O setup mantém Treino, Aposta e Documento, com trilhos de 201/402/804 m e Stock/Fácil/Médio/Difícil. Para tornar os bloqueios de 300/900 REP alcançáveis na demonstração, as vitórias dão 100/100/200/300 REP, com nível igual a `1 + floor(REP / 100)`. Os prêmios-base são R$ 500/800/2.000/4.500. Os carros de chefe também ficam bloqueados para disputa por documento.

### Dados e contrato

- `fabricantes` e `categorias` mapeiam IDs para rótulos dos chips e cabeçalhos.
- `carros[]` preserva as referências do catálogo geral. `populares[]` aponta para os três modelos à venda. `chefes[]` aponta para as cinco fichas de fase final.
- `pecasPorCarro[carroId][slot]` identifica a dupla fábrica/upgrade. `pecas` mantém o índice por slot do contrato. A DEMO persiste compra e instalação por ID de carro.
- `dealer`, `garagem`, `staging` e `multiplayer` preservam as assinaturas. `arrancada:setup` e `arrancada:staging` também publicam as IDs instaladas e a configuração quando fornecida. Lobby e sala leem o carro ativo e o resumo das peças.
- A DEMO é removível e reproduz passadas gravadas. Ela atualiza a ficha, a aderência exibida na faixa e a quantidade de LEDs conforme a montagem. A aplicação de curvas e acertos à dinâmica da corrida cabe ao motor que receber o contrato.

### Verificação

O teste em DOM cobriu as 16 rotas com e sem carro na DEMO e com a DEMO removida, 14 referências locais, compra pelo teclado, staging, resultado e as travas e instalações nos três populares. `_qa_lista.py` contém a matriz de Chromium para 678 × 322 e 1600 × 900, com verificação de overflow, console e respostas HTTP. A execução visual ficou pendente porque o ambiente bloqueou o servidor local e a inicialização do Chromium.
