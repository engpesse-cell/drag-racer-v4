# ARRANCADA 2026

Sirva esta pasta por HTTP, mantendo o atalho `arte/` acessível ao servidor. `index.html` é a entrada. Em uma máquina com Python, `python3 -m http.server 8899` nesta pasta serve o protótipo em `http://localhost:8899/index.html`. Os estilos, scripts e tipos usados são locais.

## Mapa e composição das telas

```text
Entrada → Menu ARRANCADA
Menu → Garagem → Pré-corrida → Corrida → Resultado
Menu → Pista (corrida livre) → Pré-corrida
Menu → História → Copacabana (Elena, Alex) → Pré-corrida
Resultado de Copacabana com vitória → Próximo duelo → Golden Gate (Marco, Maya) → Pré-corrida
Resultado → Revanche (mesmo duelo) | Preparação | Menu
Menu → Preparação | Dinamômetro | Ranking | Perfil
Perfil → Editar nome | Ranking
```

| Tela | Rota | Composição |
| --- | --- | --- |
| Entrada | `?tela=login` | Marca e nome do piloto junto à margem escura do cenário. O nome fica neste aparelho. |
| Menu | `?tela=menu` | A imagem da largada ancora Pista e História. Cinco destinos utilitários ficam em uma coluna. Carteira no cabeçalho e carro atual junto à ação. |
| Garagem | `?tela=garagem` | Vitrine de oficina de um lado, seletor e ficha do outro. O cenário ilustra a garagem. O seletor acessa os 21 modelos e a ficha distingue os oito com corpo 3D. |
| Pré-corrida | `?tela=pre` | Pista em toda a área com placas de piloto e oponente agrupadas como duelo. Distância, superfície, pneu e Largar ocupam a base. |
| Corrida | `?tela=corrida` | Visor da pista com árvore, percurso e posições. Instrumentos em faixa opaca acima dos controles. |
| Resultado | `?tela=resultado` | Veredito, margem, ficha e saídas na ordem de leitura. A vitória tem uma entrada de 240 ms. |
| Preparação | `?tela=loja` | Slots no topo. Peça e duas ofertas ao lado da comparação e das ações. Compra e instalação são passos distintos. |
| Ranking | `?tela=ranking` | Réguas por distância com o melhor ET, a maior terminal e o melhor 60 ft entre passadas válidas do aparelho. |
| Perfil | `?tela=perfil` | Carteira, carro atual, corridas, vitórias e primeira conquista. |
| Dinamômetro | `?tela=dino` | Grade, picos e mensagem de estado vazio. Séries medidas usam linhas distintas e escala independente por unidade. |
| História | `?tela=historia` | Um retrato recortado por cena. Uma fala liga a personagem à próxima ação. Pular vai ao duelo da fase. Marco oferece acesso à preparação. |

Tab percorre os alvos e Enter aciona o foco. Setas percorrem os controles do hub ou mudam a seleção nativa. Na história, Seta Direita avança a fala. Na pista, Espaço aciona o pedal, ↑ e ↓ pedem marcha, N aciona nitro e P pausa. Os controles da pista também respondem a clique ou toque. H abre a inspeção em uma faixa própria. O cabeçalho dá acesso ao menu durante a corrida.

## HUD

- **Marcha e km/h** têm o maior peso na faixa de instrumentos. O cronômetro e o percurso ficam no visor, acima das duas réguas de posição. Marcador quadrado para o piloto e redondo para o rival.
- **Conta-giros** com régua em aço, redline hachurado em vermelho e cursor verde para o RPM de troca fornecido pelo motor. Escala visual com o corte a 90% do comprimento para que a faixa de redline continue visível. O texto «Troque agora» e a inversão da etiqueta acompanham o cursor. Corte e quebra têm precedência. Marcha e RPM vêm do snapshot.
- **Árvore** isolada do fundo por uma placa opaca. Cada fase acende uma lâmpada e muda a instrução. A reação publicada permanece à vista. Valor negativo acende a indicação de queima.
- **Pedal, nitro e temperatura** ficam juntos em texto menor. Pedal e nitro representam o comando local. Temperatura representa a leitura publicada. Carga, pressão de pedal e desgaste dependem de dados adicionais.
- **Resultado** usa `dif` para escrever a margem à frente ou atrás. A mesma ficha reúne ET, terminal, reação e ET rival. 60 ft, prêmio e saldo chegam pelas entradas opcionais de integração.

## 678 × 322

A ordem de corte adotada foi moldura e respiro, recorte secundário da arte, apresentação simultânea de itens e, por último, ornamentação do resultado. A inspeção ganha uma linha em fluxo quando aberta. O visor cede altura antes da instrumentação. A garagem e a loja exibem uma ficha por vez, com seleção direta e setas, para preservar todos os destinos e as superfícies de interação. A comemoração usa a entrada curta do título, sem reservar área para troféu. A janela compacta tem alvos com mínimo de 32 px, texto de apoio a partir de 11 px e leituras principais a partir de 26 px.

Em retrato, o menu, a garagem, a história e a loja empilham seus painéis. O conta-giros ganha sua própria linha e os controles de corrida voltam em duas linhas. No desktop, o visor, a fotografia de ambientação e os títulos ganham espaço.

## Direção de arte e decisões de experiência

A linha vermelha identifica a largada, o comando primário e os estados de alerta. O aço organiza os separadores e o papel dá contraste às leituras maiores. Verde é sinal de medição ou de largada. Barlow Condensed sustenta títulos e números de destaque. JetBrains Mono estabiliza cronômetro, reação, carteira e leituras menores. Placas opacas mantêm a leitura sobre o recorte fotográfico ou o canvas. Transições curtas respeitam a preferência de movimento reduzido.

A história avança por ação. Elena marca o objetivo, Alex leva à primeira faixa, Marco liga a preparação à comparação e Maya apresenta a segunda faixa. Vencer Alex libera Golden Gate. Revanche mantém a pista e o rival da última passada. Perfil, ranking e história locais distinguem as sessões da fita das sessões do motor.

A fita do demo roda mesmo sem entrada após armar. Pedal antecipado demonstra a queima, e mudar de marcha mostra o estado de transição. As posições, RPM e marchas da fita são poses roteirizadas. Ações de pedal, marcha e nitro não calculam desempenho. O demo começa no Corvette Z06 com R$ 3.000. A primeira vitória de Copacabana paga R$ 5.000. As revanches desse duelo após o pagamento rendem R$ 0. A loja demo usa os preços locais e instala itens compatíveis adquiridos.

Hero, cenários e retratos vêm de `arte/lote/`, em WebP. A marca geométrica é o vetor do brand book adaptado à cor da interface. Os fundos legados de entrada e ranking entram pelo recorte. Lobby, loja, perfil e resultado legados cederam lugar ao hero, à oficina, aos boxes e à chegada com enquadramentos próprios. A árvore usa CSS. O carro lateral do visor usa SVG com pose visual selecionada por `emTroca` ou `patinando`. O logotipo em PNG, a foto de vitrine do carro e os objetos de estúdio ficaram de fora para manter o nome em texto, a silhueta genérica legível e os instrumentos livres.

## Costura Hermes

Em `demo.js`, troque `DEMO` para `false` ou retire o script do HTML. O HUD fica em «Aguardando motor». O motor pode ouvir `arrancada:acao` com `event.detail = { nome, args }` ou implementar os métodos correspondentes em `window.ARRANCADA_ACOES`. O evento `arrancada:staging`, emitido imediatamente antes de `largar()`, informa `{ distancia, carroId, historia, capitulo }` sem mudar a assinatura da ação. `window.CENA3D` pode ser uma função que recebe `#cena` ou um objeto com `montar(elemento)`. Para liberar recursos ao sair, retorne uma função de desmontagem ou exponha `desmontar()`.

A ordem da passada é `tela('corrida', dados)`, `arvore({ fase, t })` nas mudanças de fase e `estado(snapshot)` nos quadros. Antes de `resultado(obj)`, publique `tela('corrida', { premio, premioMensagem, sessentaPes })`, caso existam essas medições. `carteira({ saldo })` pode chegar independentemente. Nenhum campo adicional entra no snapshot nem no objeto de resultado.

Dados opcionais de hub em `tela(nome, dados)` incluem:

- `carros` e `carroId` para a vitrine e o carro ativo. A vitrine usa `id`, `nome`, `motor`, `temCarro`, `potHp` ou `potCv`, `motorRotulo`, `tqNm`, `tracao` e `ficha`.
- `local`, `rivalNome`, `rivalCarro`, `superficie`, `pneu` e `distancia` para apresentação da prova.
- `pecas` mapeia cada slot para uma lista de ofertas. Cada peça aceita `id`, `nome`, `preco`, `precoUsado`, `condicaoUsada` em percentual, `compativel` ou `compativeis`, `efeitoMedido`, `atual` e `comPeca`. `idUsada` identifica a oferta usada quando ela tem identificador próprio. `instaladas` mapeia slots a IDs e `compradas` contém os IDs disponíveis para instalar. Em compras recusadas, envie `mensagem(texto, 'ruim')` e preserve a carteira.
- `curva` aceita pontos `{ rpm, torqueNm, potenciaHp }` publicados. `picoTq` e `picoPotHp` são valores opcionais de bancada.
- `corridas` e `vitorias` podem preencher o perfil a partir do histórico do motor.

Inventário local consultado em `carros.json`, `carros/*.js` e `pecas/catalogos.js`. Há 18 peças publicadas somando os seis slots. O seletor aceita 18 por slot ou mais quando o motor publicar o conjunto. Preços usados publicados continuam visíveis com condição «—» até existir medida. Para visualizar o exemplo do briefing, uma oferta recebida com `condicaoUsada: 78` e `precoUsado: 5200` produz «Usada · 78% de condição · R$ 5.200». O catálogo local também contém relações finais de configuração, mostradas como configuração. Efeitos medidos, compatibilidade e instalações para conjuntos adicionais dependem da publicação pelo motor.

## Versão 2

Integrar o canvas Hermes com enquadramentos de dia e noite, testar as leituras nas duas condições e calibrar a janela de troca com séries reais. Trazer inventário e bancada por carro, comparar valores medidos com unidades e ampliar a ficha de passada com histórico de margens e parciais fornecidas pelo motor.

## Verificação

Foram verificados sintaxe dos scripts, referências locais e fluxos em DOM para as 11 rotas, navegação, fixture da fita, largada, pausa, vitória, queima, ranking, loja, quatro retratos, curvas recebidas e entrada de motor com o demo desligado. A validação de pixels, alvos, overflow, tráfego HTTP e console do navegador nos três tamanhos ficou pendente. O ambiente bloqueou a abertura de sockets do servidor local e a inicialização dos navegadores disponíveis.
