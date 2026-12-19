```markdown
| Tela | Achados P0 | P1 | P2 | Veredito |
|---|---:|---:|---:|---|
| `01-login.png` | 0 | 1 | 0 | A informação sobre o progresso local se perde no fundo. |
| `02-menu.png` | 0 | 2 | 0 | Os cartões invadem o palco e a orientação de retorno usa o rótulo errado. |
| `03-dinamometro.png` | 0 | 2 | 0 | As especificações disputam espaço com a imagem e o gráfico vazio domina a tela. |
| `04-loja-preparacao.png` | 0 | 1 | 1 | A comparação de carros expõe valores brutos e o escopo do catálogo fica enterrado. |
| `05-pre-corrida.png` | 0 | 4 | 0 | Seleção, instruções e largada perdem clareza no momento de entrar na pista. |
| `06-ranking.png` | 0 | 0 | 1 | O estado vazio é claro e o pódio tem duas segundas colocações. |
| `07-perfil.png` | 0 | 1 | 0 | O estado vazio explica a carteira, mas deixa corridas e vitórias sem resposta. |
| `08-garagem.png` | 0 | 4 | 1 | A vitrine atrasa a escolha e a ficha do carro tem imagem e peso inconsistentes. |
| `09-corrida.png` | — | — | — | não recebidas |
| `10-pausa.png` | — | — | — | não recebidas |
| `11-resultado.png` | — | — | — | não recebidas |
| **Total** | **0** | **15** | **3** | Garagem, pré-corrida e menu concentram os problemas de escolha e navegação. |

Evidência visual direta (E2), com confiança média (C2) no impacto dos achados. Escopo estático de oito PNGs de 1440 × 900, com escala 1 informada e sem recortes na análise principal. As medidas abaixo são propostas de implementação.

## 01 · Login

- **F-001 · P1.** No centro inferior de `01-login.png`, o aviso sobre o progresso local aparece em cinza-claro sobre os faróis e a névoa da pista.
  **Consequência.** O jogador pode passar por “Entrar” sem perceber onde o progresso fica gravado.
  **Correção.** Coloque “Seu progresso fica neste aparelho” imediatamente junto de “Entrar”, sobre a mesma superfície escura do controle.

## 02 · Menu

- **F-002 · P1.** No terço superior de `02-menu.png`, seis cartões ocupam quatro colunas, e a segunda linha e a faixa de instrução passam sobre o teto e o para-brisa do carro ao centro.
  **Consequência.** O jogador divide a atenção entre destinos espalhados e o carro que identifica o hub.
  **Correção.** Alinhe os seis destinos numa coluna à esquerda e reserve o centro para o carro e o rodapé para os instrumentos.
- **F-003 · P1.** A faixa abaixo dos cartões de `02-menu.png` manda retornar pelo botão “MENU”, enquanto os cantos superiores de `05-pre-corrida.png` e `08-garagem.png` mostram “VOLTAR”.
  **Consequência.** O jogador procura um comando com um nome diferente do que encontra nas duas telas.
  **Correção.** Padronize essas duas saídas como “Voltar ao menu” e retire a instrução redundante do hub.

## 03 · Dinamômetro

- **F-004 · P1.** No bloco superior de `03-dinamometro.png`, “MOTOR” e “POTÊNCIA” ficam sobre áreas claras da oficina, e “276 hp” fica sobre o metal do motor no extremo direito do bloco.
  **Consequência.** Ler a ficha exige acompanhar linhas longas e reencontrar números sobre a imagem.
  **Correção.** Reúna rótulos e valores em duas colunas próximas, sobre uma superfície escura uniforme.
- **F-005 · P1.** Na metade inferior de `03-dinamometro.png`, uma grade de 0 a 6500 ocupa quase toda a área do gráfico, embora o único dado no miolo seja “sem trocas medidas para este carro”, e a explicação abaixo menciona a API.
  **Consequência.** O jogador precisa ler o gráfico e a nota técnica antes de perceber que dali só pode aproveitar o corte.
  **Correção.** Quando faltarem medições, substitua a grade por “RPM de troca indisponível para este carro” e mantenha “Corte · 6.500 rpm” na ficha.

## 04 · Loja e preparação

- **F-006 · P1.** Nos cartões de BMW, Audi e outros carros na grade de `04-loja-preparacao.png`, aparece “NULL HP · NULL NM”, repetido no cartão do BMW à esquerda de `05-pre-corrida.png`.
  **Consequência.** O jogador tem dificuldade para distinguir uma especificação ausente de um problema no carro.
  **Correção.** Exiba “Potência e torque sem dados” nos dois locais e mantenha os valores disponíveis com suas unidades.
- **F-007 · P2.** O cabeçalho de `04-loja-preparacao.png` traz “O QUE EXISTE HOJE”, e só a nota sob os veículos informa que faltam peças publicadas, citando o “escopo do dono”.
  **Consequência.** Quem vem atrás de preparação precisa percorrer o catálogo e ler uma nota interna para saber o que está disponível.
  **Correção.** Intitule o conteúdo “Catálogo de carros” e mostre “Peças de preparação ainda indisponíveis” junto do título.

## 05 · Pré-corrida

- **F-008 · P1.** No canto inferior direito de `05-pre-corrida.png`, o botão vermelho “LOG” cobre o canto inferior direito de “LARGAR”.
  **Consequência.** A sobreposição enfraquece a distinção entre a largada e o controle vizinho.
  **Correção.** Tire “LOG” da área de “LARGAR” e valide o rodapé com zero pixels de sobreposição entre os dois.
- **F-009 · P1.** À direita de `05-pre-corrida.png`, os dois eixos mostram “NÃO AQUECE” e “SEM LEITURA”, enquanto a faixa abaixo instrui a esquentar o pneu.
  **Consequência.** O jogador recebe sinais contraditórios sobre a utilidade de aquecer os pneus deste carro.
  **Correção.** Quando os eixos forem desconhecidos, mostre “Aquecimento sem leitura para este carro” e exiba a instrução de aquecimento junto dos estados em que ela se aplica.
- **F-010 · P1.** Na coluna esquerda de `05-pre-corrida.png`, 402 m e Subaru têm um filete mais claro, enquanto o resumo de “LARGAR” mostra “402 M · EJ25” sem o nome do carro.
  **Consequência.** O jogador precisa decifrar o filete e relacionar o código do motor ao carro antes de confirmar a escolha.
  **Correção.** Marque pista e carro com “Selecionado” mais um ícone e repita a distância e o nome do modelo no resumo da largada.
- **F-011 · P1.** A faixa de instrução à direita de `05-pre-corrida.png` diz “Segure o FREIO e acelere” sem identificar as teclas.
  **Consequência.** O jogador de teclado chega à largada sem saber, a partir daquela tela, como acionar os comandos descritos.
  **Correção.** Mostre junto da largada as teclas configuradas para freio, aceleração e troca de marcha, com a ação de cada uma.

## 06 · Ranking

- **F-012 · P2.** No centro inferior de `06-ranking.png`, os degraus do pódio exibem “2 · 1 · 2”.
  **Consequência.** A repetição do segundo lugar enfraquece a credibilidade visual da tela de classificação.
  **Correção.** Corrija o degrau da direita para “3”.

## 07 · Perfil

- **F-013 · P1.** No alto de `07-perfil.png`, “CARTEIRA” aparece à esquerda e “sem dados” perto do centro, sem linhas de corridas ou vitórias, embora o cartão “PERFIL” de `02-menu.png` anuncie essas três informações.
  **Consequência.** O jogador fica sem saber se corridas e vitórias ainda estão zeradas ou se o perfil só mostra a carteira.
  **Correção.** Agrupe as três métricas num bloco e informe, junto de cada rótulo, o total conhecido ou o estado “sem dados”.

## 08 · Garagem

- **F-014 · P1.** No topo de `08-garagem.png`, o painel da direita cobre o fim da frase “Os demais aparecem na vitrine: som e…”.
  **Consequência.** Parte da explicação sobre os carros de vitrine fica ilegível.
  **Correção.** Separe cabeçalho e painel em áreas de layout distintas e confirme que o texto termina visível a 1440 × 900.
- **F-015 · P1.** No painel superior direito de `08-garagem.png`, a ficha do “Subaru Impreza WRX STi GC8” usa a cena do carro azul de `02-menu.png`, enquanto o cartão do Subaru na coluna do meio mostra uma miniatura branca de outra silhueta.
  **Consequência.** O jogador recebe duas referências visuais conflitantes para o carro que está avaliando.
  **Correção.** Use o mesmo modelo selecionado como fonte da miniatura e da prévia principal, com o nome correspondente junto de ambos.
- **F-016 · P1.** Na grade esquerda de `08-garagem.png`, sete dos oito primeiros cartões completos têm selo “SEM CARRO”, e as fichas de BMW e Audi aparecem apenas parcialmente no pé da captura.
  **Consequência.** O jogador atravessa sobretudo itens de vitrine antes de comparar outros carros disponíveis.
  **Correção.** Liste primeiro os carros jogáveis e reúna os demais em um grupo recolhível chamado “Vitrine”.
- **F-017 · P1.** A ficha direita de `08-garagem.png` atribui 1.270 kg ao “Subaru Impreza WRX STi GC8”, enquanto a ficha superior de `03-dinamometro.png` mostra 1.400 kg para o mesmo nome.
  **Consequência.** O jogador encontra massas diferentes sem contexto para decidir qual usar na comparação.
  **Correção.** Use a mesma massa quando a configuração for a mesma e identifique a versão ou a configuração junto ao peso quando houver diferença.
- **F-018 · P2.** “VER EM 3D” aparece no canto superior direito e novamente dentro da ficha direita de `08-garagem.png`, sem um rótulo que distinga o alcance das duas entradas.
  **Consequência.** O jogador precisa adivinhar se os dois controles abrem o mesmo carro.
  **Correção.** Concentre a ação na ficha do carro selecionado e nomeie o alvo no controle caso ele precise aparecer em outro lugar.

## PADRÃO DE MENU

1. **Hub com 6 entradas em texto acionável e 1 ação em destaque na pré-corrida.** No hub, a lista preserva a área hoje ocupada pelos cartões sobre o carro (`02-menu.png`, metade superior). Na pré-corrida, “Largar” merece botão preenchido porque é a ação que inicia a prova (`05-pre-corrida.png`, canto inferior direito). Use links para destinos e botões para ações, inclusive quando tiverem aparência de texto.
2. **Hub.** A 1440 × 900, ancore a coluna a 48 CSS px da borda esquerda e comece os itens perto de y = 124 CSS px. Use Rajdhani 28/34 CSS px, peso 700, linhas interativas de 48 CSS px e nomes alinhados à esquerda. Mostre o foco com um marcador `›` mais contorno visível e reserve os últimos 144 CSS px para a faixa de instrumentos analógicos abaixo do carro 3D.
3. **Garagem.** Use o mesmo eixo esquerdo e a mesma faixa inferior, com os carros jogáveis em linhas de 44 CSS px e Rajdhani 22/28 CSS px, peso 600. Aloque o centro ao carro selecionado e leve nome, potência, torque, corte e massa à faixa inferior. Identifique a seleção persistente com um selo próprio, distinto do contorno de foco.

## TECLADO

**Aceite com 0 cliques de mouse.** No Playwright, em 1440 × 900, parta da tela inicial e use apenas a API de teclado, com zero chamadas de ponteiro e zero eventos `pointerdown` de mouse. Entre, abra e volte de todos os destinos do hub, acione cada controle disponível, escolha pista e carro, largue, acelere, freie, troque marcha, pause, retome, conclua a prova e volte do resultado ao hub. Registre o elemento ativo a cada etapa, verifique foco visível e alcançável nos dois sentidos com Tab e Shift+Tab, setas dentro de cada grupo quando aplicável, Enter/Espaço nos controles correspondentes e Esc para fechar, pausar ou voltar ao nível anterior conforme o estado, com restauração ao controle de origem.

Cinco sinais visuais abaixo. O funcionamento de foco, ordem e atalhos é hipótese até o teste em execução.

1. **Foco inicial sem marca visível no quadro.** Nos cartões de `02-menu.png`, nenhum item apresenta marcador de foco inequívoco. Verifique se o primeiro destino já recebe foco visível ao entrar e se o marcador acompanha a navegação.
2. **Ordem e rolagem a verificar.** Em `08-garagem.png`, a grade segue abaixo da borda inferior enquanto a prévia tem uma ação isolada à direita. Percorra os controles nos dois sentidos e confirme sequência coerente, rolagem do item focado e ausência de saltos entre lista e ficha.
3. **Esc sem pista visual.** No alto de `05-pre-corrida.png` e `08-garagem.png`, aparece “← VOLTAR” sem indicação de Esc. Se Esc executar o retorno proposto, mostre a tecla junto da ação e verifique a restauração de foco no hub.
4. **Comandos de corrida sem teclas na instrução.** O texto à direita de `05-pre-corrida.png` nomeia freio e aceleração, mas omite as teclas. Confira se as teclas exibidas após a correção correspondem às que funcionam na pista.
5. **Instruções de seleção sugerem ponteiro.** Sob a grade de `04-loja-preparacao.png` lê-se “Toque num carro” e no cartão do Subaru em `08-garagem.png` lê-se “clique para ver em 3D”. Use instruções que mencionem seleção e confirmação por teclado e valide a abertura da prévia com Enter.

## O QUE ESTÁ CERTO

- Em `01-login.png`, o cartão inferior central combina “ENTRAR” e “IR PARA O MENU” e deixa claro o destino da ação.
- Em `05-pre-corrida.png`, os rótulos “PISTA” e “CARRO” separam as duas escolhas, e os cartões de pista mostram metros e a fração de milha.
- Em `06-ranking.png`, “RECORDES LOCAIS” e “Sem dados de corrida ainda”, no alto à esquerda, deixam claros o alcance e o estado da classificação.
```