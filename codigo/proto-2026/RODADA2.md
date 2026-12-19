# ARRANCADA 2026 · Rodada 2

## Alterações por arquivo

| Arquivo | Alteração |
| --- | --- |
| `ui.js` | Carro lateral em SVG, com carroceria de aço, vidro, pneus, aros e raios. O snapshot define a pose por `emTroca` e `patinando`, e a posição usa o percurso já recebido. O rival segue identificado na régua de posições. Garagem exibe a ficha do LS7 e a loja compara a peça selecionada com a instalada. Resultado exibe a nota de prêmio da revanche. |
| `estilo.css` | Pré-corrida e visor usam o hero da largada com véu. Golden Gate usa a arte da chegada. O SVG tem proporção fixa e transição de pose de 150 ms. As luzes apagadas são cinza fosco com contorno, e cada fase acende apenas sua lâmpada. |
| `contrato.js` | Ficha do Corvette Z06 em cv e Nm. Preços e compatibilidades publicados foram mantidos. Entraram os valores de referência e as leituras dos efeitos, a partir do catálogo local e da referência do LS7 informada pela Hermes. As assinaturas públicas e o snapshot de corrida seguem os do briefing. |
| `demo.js` | Corvette Z06 como padrão da garagem, pré-corrida e loja. A loja lista as peças compatíveis quando há catálogo do carro, mantendo visível a incompatibilidade para carros sem cobertura. A carteira começa em R$ 3.000. A primeira vitória da história em Copacabana paga R$ 5.000, e a revanche rende R$ 0 com «Primeira vitória já paga». A concessão do prêmio é persistida. Saves demo da primeira rodada recebem o crédito inicial uma vez, preservando movimentos anteriores. |
| `DESIGN.md` | Registra a revisão do visor, a economia inicial e os dados adicionais de apresentação. |

## Copy final da loja

| Estado | Texto |
| --- | --- |
| Peça de fábrica instalada | De fábrica · já instalada |
| Peça de fábrica fora da montagem | De fábrica |
| Oferta nova | Nova · R$ 18.000 |
| Oferta usada com condição publicada | Usada · 78% de condição · R$ 5.200 |
| Oferta usada com preço publicado | Usada · Condição — · R$ 5.200 |
| Upgrade instalado | Instalada no LS7 |
| Compatível, à venda | Compatível |
| Comprada, pendente de montagem | Disponível para instalar |
| Saldo insuficiente | Faltam R$ X para comprar esta peça |
| Incompatível | Incompatível com o EJ25 |
| Compatibilidade ausente | Compatibilidade — |
| Saldo ausente | Saldo — |
| Slot vazio | Catálogo não publicado |
| Efeito ausente | Efeito sem medição publicada |
| Compra recusada | Compra não concluída. Seu saldo continua em R$ X |
| Compra concluída | Compra concluída. Peça disponível para instalar. |
| Instalação concluída | Peça instalada. |

Os preços da tabela exemplificam o formato. A condição de 78% aparece quando essa leitura chega pelo catálogo.

## Verificação

Os testes em DOM cobriram as 11 rotas, os recursos locais, a pose de troca, os oito comparativos de catálogo, a troca de Corvette para Ferrari, compra e instalação, a primeira vitória de Copacabana com saldo de R$ 8.000, a revanche com saldo estável e a integração com `DEMO = false`. A nova medição de pixels nos três tamanhos requer navegador real. O sandbox desta sessão ainda bloqueia o socket do servidor local.

## Rodada 3

- `estilo.css` usa `env-015-linha-chegada.webp` no visor da corrida. Menu e pré-corrida mantêm os cenários aprovados. Os carros e o indicador são posicionados dentro do visor, com recorte nas bordas e sem ocupar espaço na grade do HUD.
- `ui.js` desenha o Corvette C5/Z06 em vermelho com capô baixo e comprido, teto inclinado, farol fino e dois aros de cinco raios. Adotei cerca de 2,6:1 para a silhueta total. A pose continua vindo de `emTroca` e `patinando`.
- O rival é prateado e ocupa a faixa ao fundo. A diferença `rival.x - carro.x` controla posição horizontal e escala visual. Quando ele sai pela esquerda, aparece «← Rival atrás». A cena oculta carro e indicação se faltarem posições. A projeção usa o snapshot existente e funciona com `DEMO = false`.
- Validei em DOM as 11 rotas, o ciclo de corrida e os casos de rival lado a lado, à frente, atrás, fora do quadro e ausente. Conferi a composição do SVG sobre a pista em uma prévia estática na largura de 678 px. A medição de overflow e console nos três tamanhos ficou pendente, pois o sandbox bloqueou tanto o servidor local quanto a inicialização do Chromium.

## Rodada 4

- A garagem usa a foto vazia `env-001-garagem-dia.webp`. A legenda de 11 px diz «Ambientação · o carro 3D substitui esta imagem no jogo». Nome, ficha e estado do carro continuam em texto.
- A tira de dez LEDs ocupa a linha existente do conta-giros. Os LEDs começam cinza, acendem em verde conforme o RPM se aproxima do ponto de troca, piscam juntos ao atingi-lo e ficam vermelhos fixos no corte. A tira fica oculta sem dados de configuração. Com movimento reduzido, a indicação de troca fica acesa sem piscar.
- O ponto é lido diretamente de `cfg.marchas[carro.marcha]`. O demo reservou o índice 0 para o neutro com `null` e manteve seus limites por marcha. A API e os campos do snapshot permanecem os mesmos.
- Os testes de DOM passaram para as 11 rotas, a legenda e os estados da tira, incluindo marchas com limites diferentes, corte e ausência de `cfg`. A nova medição de overflow e console em navegador ficou pendente porque o sandbox bloqueou o servidor local.
