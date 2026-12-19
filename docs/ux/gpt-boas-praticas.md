# Referência de UX/UI para o jogo de arrancada

## 1. Função de cada tela

| Tela | Trabalho da tela | O jogador decide | Erro clássico |
| --- | --- | --- | --- |
| Login | Colocar o jogador na sessão privada e dar um caminho claro para se recuperar de uma falha de acesso. | Entrar ou corrigir os dados. | Prender a entrada atrás de uma vinheta ou devolver um erro genérico longe dos campos. |
| Menu (hub) | Dar acesso rápido à próxima corrida e aos preparativos entre passadas. | Correr agora, mexer no carro ou consultar desempenho. | Dar o mesmo peso a Correr, Perfil e Ranking e fazer o jogador caçar a pista. |
| Garagem | Mostrar qual carro vai à pista e o que muda ao escolher outro. | Usar o carro atual, trocar ou ir preparar. | Deixar o carro em destaque no 3D parecer equipado quando ele está só em prévia. |
| Pré-corrida | Resumir o carro, as condições da prova e os comandos antes da largada. | Ir para a pista ou voltar para ajustar a escolha. | Revelar o tipo de árvore ou o comando de largada só quando a contagem já começou. |
| Corrida (HUD) | Dar sinais imediatos para largar, trocar marcha e reconhecer o fim da passada. | Quando largar e quando trocar, conforme os controles da prova. | Fazer o jogador ler números miúdos para descobrir o instante da troca. |
| Pausa | Dar uma saída segura do fluxo da corrida e um caminho curto para retomar. | Retomar ou interromper a tentativa. | Dar a Retomar e Abandonar a mesma ênfase e abrir com foco em Abandonar. |
| Resultado | Transformar a passada em um diagnóstico com desfecho, reação (RT), tempo de pista (ET) e velocidade final. | Repetir, ajustar o carro ou voltar ao hub. | Destacar a vitória ou derrota e esconder a diferença entre reação e tempo de pista. |
| Dinamômetro | Mostrar como potência e torque se comportam ao longo do giro para orientar o acerto. | Manter o acerto ou mudar o que testar na próxima puxada. | Mudar a escala dos eixos entre curvas comparadas e fazer uma diferença parecer ganho real. |
| Loja & preparação | Mostrar custo, compatibilidade e efeito esperado antes de comprar ou instalar uma peça. | Comprar, instalar ou manter o conjunto atual. | Confundir peça comprada com peça instalada ou esconder em qual carro a ação incide. |
| Ranking | Situar o jogador entre os amigos sob critérios de comparação claros. | Qual referência perseguir entre os tempos comparáveis. | Misturar tempos de distâncias ou regras diferentes sem identificar a condição junto da marca. |
| Perfil | Reunir a identidade do piloto e suas marcas pessoais. | O que consultar sobre o próprio desempenho e o que ajustar, se houver edição. | Espalhar o recorde pessoal entre contadores decorativos ou exibir a última passada como melhor marca. |

## 2. Texto clicável ou botão com moldura

| Critério | Lista textual | Botão com moldura |
| --- | --- | --- |
| Densidade | Ganha com várias opções irmãs. Use linhas alinhadas, espaçamento constante e a linha inteira acionável. | Ganha com poucas ações. Repetir caixas em todas as opções consome espaço e nivela a hierarquia. |
| Hierarquia | Ganha para destinos secundários e seleção entre pares, com marcador visível de foco. | Ganha para separar um comando decisivo, como Correr no hub ou Usar este carro na garagem. |
| Leitura à distância | Funciona com rótulos curtos, peso suficiente e fundo estável. Aumente o tipo antes de adicionar ornamentos. | A silhueta da caixa localiza a ação de relance. Dê contraste ao rótulo e à borda sobre o 3D. |
| Toque | Funciona com linha alta, área de toque de ponta a ponta e resposta visível ao pressionar. | A moldura explicita onde tocar, especialmente para ações isoladas. Reserve espaço entre alvos vizinhos. |

**Hub.** Ponha Correr em um botão de destaque e Garagem, Dinamômetro, Loja & preparação, Ranking e Perfil em uma lista vertical. **Garagem.** Use linhas para comparar carros, com nome e marcador “Em uso”, e um botão junto da prévia para confirmar a troca. Sobre a cena, use fundo tinta `#090B0F`, rótulos off-white `#E8E4DA` em Rajdhani com peso suficiente, prata `#BFC4CB` nas divisões e vermelho `#C91F2C` no destaque principal.

No toque, adote **44 × 44 CSS px** como meta de conforto para a área acionável. O critério **WCAG 2.2 AA 2.5.8** pede **24 × 24 CSS px** ou uma exceção aplicável, como espaçamento suficiente. [WCAG 2.2 — Target Size (Minimum)](https://www.w3.org/TR/WCAG22/#target-size-minimum), [Game Accessibility Guidelines — alvos espaçados](https://gameaccessibilityguidelines.com/ensure-interactive-elements-virtual-controls-are-large-and-well-spaced-particularly-on-small-or-touch-screens/)

## 3. Navegação 100% por teclado no PC

A **WCAG 2.2** estabelece operação por teclado (2.1.1 A), saída sem armadilha (2.1.2 A), ordem de foco significativa (2.4.3 A), foco visível (2.4.7 AA) e componente focado pelo menos parcialmente visível diante de sobreposições do jogo (2.4.11 AA). A **WAI-ARIA APG** descreve as convenções por componente. As **Game Accessibility Guidelines** pedem que toda a interface aceite o mesmo método de entrada da partida. [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI-ARIA APG — Developing a Keyboard Interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/), [Game Accessibility Guidelines — mesmo método de entrada](https://gameaccessibilityguidelines.com/ensure-that-all-areas-of-the-user-interface-can-be-accessed-using-the-same-input-method-as-the-gameplay/)

| Item | Padrão para o jogo | Mínimo verificável |
| --- | --- | --- |
| Foco inicial e retorno | No login, primeiro **Tab** leva ao primeiro campo. Ao entrar no hub por teclado, dê foco a Correr. Na garagem, entre no seletor pelo carro em uso. Ao voltar, restaure o item que abriu a tela ou o equivalente mais próximo. Em pausa modal, comece em Retomar. | A primeira ação relevante fica acessível sem clique. Em cada transição, o foco chega ao alvo previsto e permanece visível. [APG — foco no teclado](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/), [APG — modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) |
| Tab e Shift+Tab | Siga a ordem lógica do DOM e da tarefa. Cada link ou botão independente recebe uma parada. Cada grupo composto tem uma entrada na sequência. | Tab avança e Shift+Tab inverte a ordem. Itens ocultos ficam fora do percurso. Fora de modais, o jogador pode sair do jogo para o navegador com o teclado. [APG — sequência de Tab](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#keyboardnavigationbetweencomponents) |
| Setas dentro do grupo | Em um seletor de carros ou abas, use ↑/↓ no eixo vertical e ←/→ no horizontal, segundo o padrão do componente. No hub, ↑/↓ pode complementar Tab entre as opções visíveis. Mova o foco real. | As setas chegam a todas as opções do grupo e Tab sai dele. Percorrer a prévia pode mudar o carro exibido. Equipar exige confirmação. [APG — foco em componentes compostos](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/), [APG — grupo de opções](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) |
| Enter e Espaço | **Enter ou Espaço** aciona um botão HTML. **Enter** segue um link HTML. Use botão para comandos e link para destinos. | Um pressionamento dispara uma ação. Espaço em botão focado ativa sem rolar a página. Ao entrar ou retomar, uma tecla ainda segurada no menu deve ser solta antes de acionar a corrida. [APG — botão](https://www.w3.org/WAI/ARIA/apg/patterns/button/), [APG — link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) |
| Esc | Na corrida, abre a pausa quando a tecla estiver disponível para a página. No modal, fecha só a camada superior, com Tab e Shift+Tab circulando dentro dela enquanto aberta. Em subtela de jogo, Esc volta um nível. Mantenha ações visíveis de Voltar, Fechar ou Retomar. | Fechar devolve o foco ao acionador ou ao contexto de corrida, conforme a origem. Abandonar exige ação explícita. Com Esc reservado pelo navegador, a pausa tem um comando alcançável por teclado. [APG — modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) |
| Foco visível | Use contorno sólido claro sobre área escura e um marcador junto ao item da lista. Mostre seleção com ✓ e rótulo “Em uso”. Preserve o indicador em alto contraste do navegador. | Em escala de cinza é possível apontar o item focado e o carro em uso, inclusive quando estiverem em linhas diferentes. Nenhum indicador fica recortado ou encoberto. [WCAG 2.2 — uso de cor](https://www.w3.org/TR/WCAG22/#use-of-color), [APG — foco visível e previsível](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#discernibleandpredictablekeyboardfocus) |

**Aceite de lançamento.** No navegador com mouse desconectado, percorra login → hub → garagem → pré-corrida → largada e troca → pausa/retomada → resultado → repetir. A partir do hub, visite dinamômetro, loja & preparação, ranking e perfil. Complete **100% das ações disponíveis nas 11 telas com 0 cliques de mouse**, incluindo correção de erro de login e saídas de modal. Verifique **0 armadilhas**, **0 ativações duplicadas** e **0 ativações de corrida causadas por tecla segurada na transição**. Enquanto a corrida tem foco, setas e Espaço atuam no jogo sem rolar a página. Nos menus e campos, voltam ao comportamento de interface.

## 4. HUD de corrida

| Onde | O que fica | Quando |
| --- | --- | --- |
| Alto, próximo ao centro e à linha de visão da pista | Árvore de largada com preparação, contagem, liberação e queima. | Do alinhamento até a confirmação da largada. Recolha após o sinal cumprir seu papel. |
| Centro inferior, logo abaixo da visão da pista | Conta-giros de leitura periférica, marcha atual em dígito grande e sinal **↑ TROCA** junto da faixa de RPM. Velocidade com unidade no mesmo bloco em tamanho secundário. | Conta-giros e marcha desde a preparação. Sinal de troca só quando há ação disponível. |
| Canto superior livre | Distância percorrida no ¼ de milha em uma barra curta e chegada inequívoca. Exiba tempo decorrido em posição secundária se ajudar a ler a passada. | Depois da largada, sem competir com a marcha. |
| Cantos inferiores no celular, fora do espaço dos instrumentos | Controles de toque com rótulo ou ícone reconhecível e estado pressionado visível. Acesso à pausa em um canto superior. | Durante a condução, sem cobrir luzes, troca ou pista quando o polegar estiver sobre o comando. |

Mantenha a pista e a linha de chegada livres de sobreposições. Deixe RT, parciais, histórico, recordes, recompensas e telemetria de acerto para o resultado ou dinamômetro. Atalhos explicados na pré-corrida ou na pausa liberam espaço no HUD. Velocímetro duplicado, minipista e avisos decorativos disputam atenção com a troca.

### Árvore de largada em 0,3 s

- **Sportsman (Full Tree).** Três âmbar sequenciais, de cima para baixo, com **0,50 s** entre eles. Verde **0,50 s** após o terceiro âmbar. **Pro Tree.** Os três âmbar acendem juntos. Verde **0,40 s** depois, no padrão descrito pela NHRA. Vermelho indica queima de largada. Identifique o tipo de árvore na pré-corrida. [NHRA 101](https://www.nhra.com/nhra-101), [NHRA — Foul Start](https://www.nhra.com/nhra-101/nhra-glossary)
- **Desenho.** Do topo para baixo, fixe posições para pré-stage e stage menores, três âmbar grandes, verde e vermelho. Use fundo tinta opaco, discos apagados vazados e acesos sólidos, sem halo. Se houver duas colunas, marque a do jogador com “SUA PISTA” e contorno estável. Junto da árvore, mostre “ALINHANDO” ou “PRONTO” antes da contagem, “AGUARDE” nos âmbar, **▶ LARGA** no verde e **× QUEIMOU** no vermelho. Posição, preenchimento e símbolo carregam a leitura mesmo sem cor ou som. Use o mesmo evento da corrida para atualizar luz e rótulo no mesmo quadro, sem fade. [Game Accessibility Guidelines — informação além da cor](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/)
- **Meta de leitura do jogo.** Mostre 10 recortes de **300 ms** em ordem aleatória, sobre a pista em movimento, com áudio desligado. Teste a menor janela suportada no PC e o menor celular suportado, inclusive em cinza. Pelo menos **4 de 5 jogadores casuais** devem identificar a própria pista e o estado correto (alinhando/pronto, aguarde, larga ou queimou) em **9 de 10** tentativas por condição. Colete a resposta após ocultar o recorte para medir reconhecimento sem misturar com o tempo de apertar a tecla.

## 5. Anti-slop de jogo

| Defeito | Sinal observável |
| --- | --- |
| Hierarquia achatada | Correr, Ranking e Perfil aparecem com o mesmo tamanho, preenchimento e peso. |
| Paleta fora da marca | Roxo ou glow aparece em contornos, botões ou instrumentos, competindo com o vermelho funcional e o off-white dos rótulos. |
| HUD dependente do cenário | O número da marcha perde a borda legível quando um farol ou placa clara passa atrás. |
| Tipografia de depuração | Aparecem chaves como `engine_rpm`, valores com seis casas decimais ou unidades desalinhadas. |
| Dígitos instáveis | Marcha, velocidade ou cronômetro deslocam os elementos vizinhos a cada mudança de largura. |
| Estados indistinguíveis | Foco, carro equipado e bloqueio são representados pela mesma variação de tom, sem marcador persistente. |
| Enquadramento de vitrine genérica | Na garagem, a câmera corta a frente do carro no enquadramento padrão ou o pneu parece flutuar sobre o piso por falta de sombra de contato. |
| Instrumentação cenográfica | As divisões do conta-giros indicam uma faixa diferente do valor numérico de RPM. |
| Transição que atrasa o comando | O verde começa a aparecer em fade ou o menu aceita Enter antes de mostrar qual item recebeu foco. |
| Desktop espremido no celular | O HUD é reduzido inteiro e o polegar cobre a marcha ou a árvore durante um comando de toque. |
