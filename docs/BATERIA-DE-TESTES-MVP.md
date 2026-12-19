Reading additional input from stdin...
OpenAI Codex v0.169.0
--------
workdir: /tmp
model: gpt-6.1-sol
provider: openai
approval: never
sandbox: read-only
reasoning effort: none
reasoning summaries: none
session id: 01a1eaa7-e914-7743-86dd-e4f97ac5ad70
--------
user
Consultoria do jogo DRAG RACER V4 (arrancada 3D no navegador, three.js, iPhone, marcas reais, estilo Drag Racer V3). Responda em português, em lista, sem introdução. Preciso da BATERIA DE TESTES DO MVP, pronta para virar checklist executável.

ESTADO MEDIDO HOJE (o que existe de verdade):
- 21 carros no catálogo, 8 com carroceria 3D (Ferrari 458 84k tri, Corvette Z06 43k, BMW E36 29k, Corvette C5 44k, Supra 225k, Audi Quattro B2 48k, Impreza 22B 80k, Impreza EJ25 em código 6k).
- Física por ficha real (curva de torque, câmbio, final, massa), câmbio automático no toque, pista de 402 m modelada (asfalto até 1.100 m), árvore de largada, resultado com ET e reação.
- Medido: BMW E36 16,97 s / 146,7 km/h; Ferrari 458 13,888 s / 202,6 km/h; Audi 17,05 s.
- Rodas: módulo novo em código (aro/pneu/disco/pinça) montado só no E36 (205/60 R15).
- BUGS ABERTOS: botão LARGAR às vezes não responde (jogo não carregado), som do motor sem blocos de áudio no desktop, câmera de corrida com enquadramento ruim no celular em retrato, miniaturas da garagem estavam saindo no tamanho natural, pré-corrida lista só 2 carros, roda branca/sem roda nos modelos antigos.
- Não existe: loja com vendedor, modo carreira, personagens, laboratório de suspensão, HUD de suspensão.

Entregue:
1) BATERIA DE TESTES DE MECÂNICA: lista numerada de casos (entrada → ação → resultado esperado → como verificar), cobrindo menu, garagem, pré-corrida, largada, corrida, troca, resultado, dinheiro/save.
2) BATERIA DE FÍSICA: casos com valor esperado e tolerância (ET, velocidade na meta, marcha lenta, corte, tempos de troca, patinagem, transferência de peso). Diga o que é aprovado/reprovado por número.
3) BATERIA DE LAYOUT/UI: itens verificáveis (alvo mínimo de toque, contraste mínimo, nenhum elemento cortado, nenhum texto sobreposto, safe area do iPhone, legibilidade do HUD a 390x844 e 1440x900).
4) Para cada bateria, o que um script automatizado consegue provar sozinho e o que exige olho humano — seja explícito.
5) Qual é o CRITÉRIO DE SAÍDA do MVP: que conjunto mínimo de testes verdes autoriza mandar o jogo para outra pessoa jogar.
codex
Vou organizar os casos com critérios de aprovação e separar os valores já medidos das metas provisórias. Também vou conferir as referências de acessibilidade para os limites de toque e contraste.
web search: 
web search: site.w3.org WCAG 2.2 target size minimum 24 contrast 4.5 ...
codex
1. **Preparação comum — checklist e evidências**
   - [ ] Registrar em cada execução: versão/build, navegador, aparelho, resolução, carro, configuração, resultado, log e captura da falha.
   - [ ] Executar no Safari de um iPhone real em **390×844 CSS px** e no navegador desktop declarado como suportado em **1440×900 CSS px**. Emulação complementa o iPhone; não substitui.
   - [ ] Usar save limpo e save existente. Para física, fixar carro original, pista, aderência, assistência, procedimento de largada e seed.
   - [ ] Instrumentar: estado do jogo, prontidão dos assets, posição, velocidade, RPM, marcha, acelerador, eventos de troca, verde, movimento inicial, cruzamento da meta e transações do save.
   - [ ] Identificar cada caso como **PASSOU / FALHOU / BLOQUEADO / NÃO APLICÁVEL**, com evidência. Recurso obrigatório ausente fica **BLOQUEADO**, nunca verde.
   - [ ] Distinguir catálogo de carros jogáveis: existem **21 entradas e 8 carrocerias 3D**. Declarar quais podem correr; entradas indisponíveis precisam explicar isso.
   - [ ] Excluir desta entrega: vendedor, carreira, personagens, laboratório e HUD de suspensão.

2. **Bateria de mecânica — entrada → ação → resultado esperado → verificação**
   
   | ID | Entrada → ação | Resultado esperado | Como verificar |
   |---|---|---|---|
   | M01 | Save limpo → abrir jogo | Menu utilizável; nenhum erro fatal | Console, estado e captura |
   | M02 | Cache vazio/rede lenta → tocar LARGAR durante carregamento | Botão indisponível com indicação de carga; habilita quando dependências estiverem prontas | Simular atraso; verificar prontidão e estado do botão |
   | M03 | Jogo pronto → tocar LARGAR uma vez | Exatamente uma transição para o próximo estado | Repetir 30 vezes por plataforma; **zero toques perdidos** |
   | M04 | Menu → tocar LARGAR rapidamente 10 vezes | Uma única corrida; sem cena, áudio ou cobrança duplicados | Contadores de instâncias e eventos |
   | M05 | Menu → abrir garagem → voltar, 20 vezes | Navegação consistente; seleção preservada; sem travamento | Assertivas de estado e inspeção |
   | M06 | Garagem → percorrer catálogo inteiro | Exatamente 21 IDs únicos; nome/ficha associados ao carro correto | Comparar interface ao catálogo |
   | M07 | Garagem → selecionar cada um dos 8 modelos 3D | Carro correto; quatro rodas visíveis; nenhum material branco acidental ou asset faltante | Log de assets e inspeção por quatro ângulos |
   | M08 | E36 selecionado → inspecionar rodas | Aro, pneu, disco e pinça montados; configuração 205/60 R15; sem peças flutuando | Configuração e inspeção parado/em movimento |
   | M09 | Garagem → carregar todas as miniaturas | Imagens limitadas ao cartão, proporção preservada; nenhum tamanho natural invadindo a tela | Medir caixas e capturar tela |
   | M10 | Cada carro habilitado → abrir pré-corrida | Seleção correta e todos os participantes elegíveis acessíveis; nenhum limite acidental de dois | Comparar IDs elegíveis com lista exibida, incluindo rolagem |
   | M11 | Pré-corrida → cancelar → escolher outro carro → iniciar | Ficha, modelo e física usam o novo ID | Conferir ID nos três sistemas |
   | M12 | Pré-corrida pronta → iniciar árvore | Uma sequência completa; verde e relógios coerentes | Log com timestamps |
   | M13 | Antes do verde → tentar sair | Aplicar regra explícita de queimada; nenhuma vitória válida por antecipação | Injetar saída 100 ms antes do verde |
   | M14 | Verde → sair com atraso conhecido | Reação representa o atraso; ET segue convenção definida em F05 | Eventos e resultado |
   | M15 | Corrida → manter aceleração | Carro avança; marcha/RPM/velocidade acompanham telemetria; meta em 402 m | Comparar HUD e simulação |
   | M16 | Corrida automática → atravessar todas as trocas | Uma troca por evento; sem saltos indevidos, marcha zero ou travamento | Sequência de marchas e RPM |
   | M17 | Corrida → cruzar 402 m | Resultado gerado uma vez; ET, reação e velocidade congelados | Evento único e valores antes/depois |
   | M18 | Resultado → revanche, 10 vezes | Posição, relógios, marcha e árvore reiniciados; sem resultado anterior residual | Assertivas no início de cada corrida |
   | M19 | Corrida → colocar navegador em segundo plano por 10 s → voltar | Pausa/retomada conforme regra definida; nenhum salto de posição, ET absurdo ou resultado gratuito | Telemetria e ensaio real |
   | M20 | Desktop/iPhone → primeiro gesto → correr → silenciar/reativar | Motor audível após gesto; mute efetivo; áudio sem duplicação na revanche | Estado do áudio, sinal de saída e escuta |
   | M21 | Falha no carregamento de um modelo → iniciar | Mensagem recuperável e opção de tentar novamente/voltar; nenhuma tela presa | Interceptar requisição e falhar asset |
   | M22 | Saldo conhecido → concluir corrida com recompensa `R` | Saldo final = inicial + `R`, uma única vez | Comparar ledger/save; reabrir resultado e recarregar |
   | M23 | Seleção/saldo alterados → recarregar e fechar/reabrir navegador | Dados confirmados persistem; corrida interrompida não concede recompensa | Ler save e conferir UI |
   | M24 | Save ausente, inválido ou de versão anterior → abrir | Recuperação/migração definida; sem crash, `NaN` ou saldo negativo acidental | Fixtures de save |
   | M25 | Armazenamento indisponível → jogar | Aviso de que progresso não será salvo; jogo continua sem alegar persistência | Simular erro de gravação |
   
   - [ ] **Dinheiro/save:** se ainda não existem, M22–M25 ficam bloqueados até decidir o escopo. Um MVP sem economia pode dispensá-los somente removendo promessas, saldo e recompensas da interface.
   - **Script prova sozinho:** contagens, IDs, estados, eventos únicos, prontidão, regras financeiras, persistência e ausência de erros capturados.
   - **Exige humano:** correspondência visual do carro, rodas corretas, som reconhecível e agradável, clareza do carregamento e sensação dos comandos. Detectar sinal de áudio não prova que o som está bom.

3. **Bateria de física — valores, tolerâncias e reprovação**
   - **Convenção:** valores medidos hoje são **referências de regressão**, não comprovação de fidelidade ao carro real. RPM, duração de troca, aderência e suspensão precisam de parâmetros versionados; não há dados suficientes para inventar números reais desses carros.
   - **Regra:** limites abaixo são inclusivos. Fora do intervalo = **reprovado**. Sem referência necessária = **bloqueado**.

   | ID | Caso / procedimento | Aprovação numérica |
   |---|---|---|
   | F01 | E36 original; 10 corridas com entrada idêntica | Cada ET entre **16,63 e 17,31 s**; velocidade na meta entre **143,8 e 149,6 km/h** — ±2% do medido |
   | F02 | Ferrari 458 original; mesmo protocolo | Cada ET entre **13,610 e 14,166 s**; velocidade entre **198,5 e 206,7 km/h** — ±2% |
   | F03 | Audi Quattro; mesmo protocolo | Cada ET entre **16,71 e 17,39 s** — ±2%. Velocidade: **bloqueada até registrar referência** |
   | F04 | Mesma entrada/seed; renderização a 30, 60 e 120 FPS | Diferença entre extremos: **ET ≤0,05 s**, velocidade na meta **≤0,5 km/h**; sem perda de tempo simulado |
   | F05 | Reações programadas de 0,100; 0,300; 0,500 s | Erro de reação **≤0,010 s**. ET contado do movimento inicial à meta: diferença **≤0,02 s** entre ensaios equivalentes |
   | F06 | Cruzar meta com diferentes passos de simulação | Meta em **402,00 ±0,05 m**; erro do instante interpolado **≤0,010 s**. Velocidade capturada nesse instante, não na tela seguinte |
   | F07 | Motor ligado, acelerador zero, transmissão desacoplada ou carro retido; observar 10 s após estabilização | RPM dentro de **±5% de `idleRPM`**; zero apagamentos involuntários |
   | F08 | Aceleração total sem carga até o limitador | Pico **≤`redlineRPM` + 2%**; corte atua até **um passo de física** após atingir limiar; RPM permanece finito |
   | F09 | Forçar 20 trocas de cada par de marchas | Duração efetiva dentro de **±máx.(10 ms, um passo de física)** do `shiftTime` configurado; **zero eventos duplicados** |
   | F10 | Troca em velocidade estável, embreagem travada antes/depois | RPM pós-troca dentro de **±2%** de `RPM_antes × relação_nova/relação_antiga`, descontada a variação medida de velocidade |
   | F11 | Avaliar curva em cada ponto da ficha e entre pontos | Torque nos pontos: erro **≤1%**; interpolação contra função de referência independente: **≤1%**; nenhum `NaN` |
   | F12 | Velocidade constante, sem patinagem e transmissão acoplada | RPM calculada por velocidade, raio dinâmico, marcha e diferencial: erro **≤2%** |
   | F13 | E36 com pneu nominal 205/60 R15 | Diâmetro nominal **0,627 m ±1%**. Raio dinâmico, se diferente, deve ser parâmetro explícito |
   | F14 | Ensaio de tração com `μ`, carga e torque conhecidos, abaixo e acima do limite | Força longitudinal **≤μ × carga normal +2%** no modelo simplificado; torque excedente não vira aceleração ilimitada |
   | F15 | Ensaio de patinagem com demanda de força = **150%** do limite | Indicador de saturação/patinagem ativo em até **dois passos**; valores finitos. Se há dinâmica de roda, escorregamento positivo e maior que no ensaio a **50%** |
   | F16 | Ensaio sem patinagem com demanda = **50%** do limite | Se há dinâmica de roda: `|κ| ≤0,05`, usando `κ=(ωr−v)/máx.(|v|,1 m/s)`; verificar com `v≥5 m/s` |
   | F17 | Transferência longitudinal; fixture `m=1.000 kg`, `a=5 m/s²`, `h=0,5 m`, entre-eixos `L=2,5 m` | Transferência traseira esperada **1.000 N ±5%** por `ΔF=m·a·h/L`; dianteira perde o mesmo valor |
   | F18 | Mesmo fixture; aceleração zero e frenagem | A `a=0`: transferência **0 ±10 N**. A `a=−5`: transferência traseira **−1.000 N ±5%**; soma das cargas = `mg ±1%`; nenhuma carga negativa |
   | F19 | 100 corridas sequenciais e ensaios nos extremos permitidos de RPM/velocidade | **Zero** `NaN`, infinitos, marchas inválidas ou movimento reverso sem comando; **100/100** conclusões válidas |

   - [ ] Se não há dinâmica de roda, F15–F16 não podem validar “patinagem real”: testar saturação de tração e registrar essa limitação.
   - [ ] Se transferência de peso não está implementada, F17–F18 ficam bloqueados. Para um MVP com física simplificada, podem sair do escopo explicitamente; animação de carroceria não comprova transferência física.
   - [ ] Para os outros cinco carros com carroceria 3D: validar ficha, executar F04–F12 aplicáveis e registrar ET/velocidade de referência revisados antes de congelar a versão.
   - **Script prova sozinho:** todos os limites numéricos acima, desde que compare com fórmulas/fixtures independentes. Comparar duas saídas da mesma função não valida a física.
   - **Exige humano:** coerência perceptiva entre aceleração, som, trocas, rodas e carroceria. Fidelidade real exige ficha identificada e dados de desempenho com condições comparáveis; os três tempos fornecidos não bastam.

4. **Bateria de layout/UI — repetir nas duas resoluções**
   
   | ID | Checklist verificável | Critério de aprovação |
   |---|---|---|
   | U01 | Medir área clicável de todos os controles | Meta do MVP: **≥44×44 CSS px** no navegador; tocar centro e quatro bordas aciona o controle certo |
   | U02 | Medir contraste de texto | **≥4,5:1** para texto comum; **≥3:1** para texto grande, a partir de 24 CSS px ou aproximadamente 18,7 CSS px em negrito |
   | U03 | Medir contraste de controles e informação gráfica essencial | **≥3:1** contra cores adjacentes; verde/queimada/seleção também têm texto, símbolo ou forma |
   | U04 | Abrir menu, garagem, pré-corrida e resultado | **Zero** elementos essenciais cortados; **zero** sobreposições não intencionais; rolagem alcança todo conteúdo |
   | U05 | Conferir miniaturas de todos os carros | Imagem contida no cartão; nenhuma invade botão, texto ou cartão vizinho |
   | U06 | Conferir iPhone com notch e indicador inferior | Controles/HUD dentro da área segura; aplicar `env(safe-area-inset-*)`; **zero** áreas de toque sob recortes ou indicador |
   | U07 | Mostrar/recolher barras do Safari; alternar orientação e retornar | Layout recalculado; botão LARGAR e HUD continuam alcançáveis; canvas sem distorção |
   | U08 | Observar HUD durante corrida | Meta interna: números principais **≥24 CSS px**, rótulos **≥14 CSS px**; velocidade, marcha e RPM legíveis sem zoom |
   | U09 | Capturar câmera em largada, meio e meta, nos 8 carros | Carro identificável e trajetória visível; HUD não encobre informação necessária; enquadramento aprovado em retrato |
   | U10 | Exibir nomes longos, maior saldo e resultados extremos válidos | Nenhum texto sobreposto, unidade escondida ou botão deslocado para fora |
   | U11 | Conferir contraste do HUD sobre pista, céu, carro e árvore | Limites de U02–U03 mantidos nos fundos reais; usar painel de apoio quando necessário |
   | U12 | Fazer 10 largadas no iPhone segurando normalmente | **10/10** comandos intencionais reconhecidos; zero acionamentos do controle vizinho |
   
   - **Referências:** 44 pt é a orientação nativa da [Apple para botões](https://developer.apple.com/design/human-interface-guidelines/buttons); **44 CSS px é a meta adotada aqui para a web**, não equivalência universal de unidades. Contraste segue [WCAG 2.2](https://www.w3.org/TR/2023/REC-WCAG22-20231005/). Área segura segue a orientação de [layout da Apple](https://developer.apple.com/design/human-interface-guidelines/layout).
   - **Script prova sozinho:** dimensões DOM, interseções geométricas, overflow, tamanho de fonte, contraste de cores conhecidas e regressão de screenshots.
   - **Exige humano:** enquadramento 3D, leitura em movimento, conforto do polegar, rodas/materiais e comportamento no iPhone real. Auditoria DOM não avalia automaticamente texto desenhado no canvas nem contraste sobre todo fundo 3D.

5. **Critério de saída do MVP — autorização para enviar a um testador**
   - [ ] **Escopo congelado:** catálogo com 21 entradas corretas; conjunto jogável explícito. Todo carro habilitado passa seleção → pré-corrida → corrida → resultado → revanche.
   - [ ] **Mecânica:** todos os casos obrigatórios M01–M25 verdes nas duas plataformas; dispensas de economia documentadas conforme item 2.
   - [ ] **LARGAR:** M02–M04 verdes, incluindo **30/30 ativações válidas por plataforma** e nenhuma corrida duplicada.
   - [ ] **Física:** F01–F13 e F19 verdes onde aplicáveis; tração testada; patinagem e transferência aprovadas ou declaradas fora do escopo. Nenhuma referência obrigatória sem parâmetro.
   - [ ] **Interface:** U01–U12 verdes; câmera aprovada em **390×844**; miniaturas contidas; nenhuma roda ausente/branca acidental nos carros jogáveis.
   - [ ] **Áudio:** motor funciona após gesto no desktop e no iPhone; mute e revanche passam sem áudio duplicado.
   - [ ] **Estabilidade:** **20 corridas completas consecutivas por plataforma**, alternando todos os carros habilitados, sem crash, congelamento, perda de controle, resultado inválido ou perda de save.
   - [ ] **Desempenho no iPhone declarado:** meta proposta de **95% dos intervalos entre frames ≤33,3 ms**, durante corrida após carregamento; nenhuma parada superior a **250 ms**. Medir em três corridas consecutivas.
   - [ ] **Teste externo observado:** uma pessoa que não desenvolveu o jogo consegue abrir, escolher carro, largar, terminar, entender o resultado e repetir **sem instrução verbal**.
   - [ ] **Zero bloqueadores abertos:** falha de largada, pré-corrida omitindo elegíveis, câmera inutilizável, áudio obrigatório ausente, carro jogável sem rodas, corrupção de save ou resultado incorreto impedem envio. Defeitos cosméticos restantes devem estar registrados.
   - [ ] Registrar aprovação da build exata. Essa saída autoriza **teste externo do MVP**; publicação comercial com marcas e modelos reais exige avaliação própria de direitos de uso.
tokens used
9,853
1. **Preparação comum — checklist e evidências**
   - [ ] Registrar em cada execução: versão/build, navegador, aparelho, resolução, carro, configuração, resultado, log e captura da falha.
   - [ ] Executar no Safari de um iPhone real em **390×844 CSS px** e no navegador desktop declarado como suportado em **1440×900 CSS px**. Emulação complementa o iPhone; não substitui.
   - [ ] Usar save limpo e save existente. Para física, fixar carro original, pista, aderência, assistência, procedimento de largada e seed.
   - [ ] Instrumentar: estado do jogo, prontidão dos assets, posição, velocidade, RPM, marcha, acelerador, eventos de troca, verde, movimento inicial, cruzamento da meta e transações do save.
   - [ ] Identificar cada caso como **PASSOU / FALHOU / BLOQUEADO / NÃO APLICÁVEL**, com evidência. Recurso obrigatório ausente fica **BLOQUEADO**, nunca verde.
   - [ ] Distinguir catálogo de carros jogáveis: existem **21 entradas e 8 carrocerias 3D**. Declarar quais podem correr; entradas indisponíveis precisam explicar isso.
   - [ ] Excluir desta entrega: vendedor, carreira, personagens, laboratório e HUD de suspensão.

2. **Bateria de mecânica — entrada → ação → resultado esperado → verificação**
   
   | ID | Entrada → ação | Resultado esperado | Como verificar |
   |---|---|---|---|
   | M01 | Save limpo → abrir jogo | Menu utilizável; nenhum erro fatal | Console, estado e captura |
   | M02 | Cache vazio/rede lenta → tocar LARGAR durante carregamento | Botão indisponível com indicação de carga; habilita quando dependências estiverem prontas | Simular atraso; verificar prontidão e estado do botão |
   | M03 | Jogo pronto → tocar LARGAR uma vez | Exatamente uma transição para o próximo estado | Repetir 30 vezes por plataforma; **zero toques perdidos** |
   | M04 | Menu → tocar LARGAR rapidamente 10 vezes | Uma única corrida; sem cena, áudio ou cobrança duplicados | Contadores de instâncias e eventos |
   | M05 | Menu → abrir garagem → voltar, 20 vezes | Navegação consistente; seleção preservada; sem travamento | Assertivas de estado e inspeção |
   | M06 | Garagem → percorrer catálogo inteiro | Exatamente 21 IDs únicos; nome/ficha associados ao carro correto | Comparar interface ao catálogo |
   | M07 | Garagem → selecionar cada um dos 8 modelos 3D | Carro correto; quatro rodas visíveis; nenhum material branco acidental ou asset faltante | Log de assets e inspeção por quatro ângulos |
   | M08 | E36 selecionado → inspecionar rodas | Aro, pneu, disco e pinça montados; configuração 205/60 R15; sem peças flutuando | Configuração e inspeção parado/em movimento |
   | M09 | Garagem → carregar todas as miniaturas | Imagens limitadas ao cartão, proporção preservada; nenhum tamanho natural invadindo a tela | Medir caixas e capturar tela |
   | M10 | Cada carro habilitado → abrir pré-corrida | Seleção correta e todos os participantes elegíveis acessíveis; nenhum limite acidental de dois | Comparar IDs elegíveis com lista exibida, incluindo rolagem |
   | M11 | Pré-corrida → cancelar → escolher outro carro → iniciar | Ficha, modelo e física usam o novo ID | Conferir ID nos três sistemas |
   | M12 | Pré-corrida pronta → iniciar árvore | Uma sequência completa; verde e relógios coerentes | Log com timestamps |
   | M13 | Antes do verde → tentar sair | Aplicar regra explícita de queimada; nenhuma vitória válida por antecipação | Injetar saída 100 ms antes do verde |
   | M14 | Verde → sair com atraso conhecido | Reação representa o atraso; ET segue convenção definida em F05 | Eventos e resultado |
   | M15 | Corrida → manter aceleração | Carro avança; marcha/RPM/velocidade acompanham telemetria; meta em 402 m | Comparar HUD e simulação |
   | M16 | Corrida automática → atravessar todas as trocas | Uma troca por evento; sem saltos indevidos, marcha zero ou travamento | Sequência de marchas e RPM |
   | M17 | Corrida → cruzar 402 m | Resultado gerado uma vez; ET, reação e velocidade congelados | Evento único e valores antes/depois |
   | M18 | Resultado → revanche, 10 vezes | Posição, relógios, marcha e árvore reiniciados; sem resultado anterior residual | Assertivas no início de cada corrida |
   | M19 | Corrida → colocar navegador em segundo plano por 10 s → voltar | Pausa/retomada conforme regra definida; nenhum salto de posição, ET absurdo ou resultado gratuito | Telemetria e ensaio real |
   | M20 | Desktop/iPhone → primeiro gesto → correr → silenciar/reativar | Motor audível após gesto; mute efetivo; áudio sem duplicação na revanche | Estado do áudio, sinal de saída e escuta |
   | M21 | Falha no carregamento de um modelo → iniciar | Mensagem recuperável e opção de tentar novamente/voltar; nenhuma tela presa | Interceptar requisição e falhar asset |
   | M22 | Saldo conhecido → concluir corrida com recompensa `R` | Saldo final = inicial + `R`, uma única vez | Comparar ledger/save; reabrir resultado e recarregar |
   | M23 | Seleção/saldo alterados → recarregar e fechar/reabrir navegador | Dados confirmados persistem; corrida interrompida não concede recompensa | Ler save e conferir UI |
   | M24 | Save ausente, inválido ou de versão anterior → abrir | Recuperação/migração definida; sem crash, `NaN` ou saldo negativo acidental | Fixtures de save |
   | M25 | Armazenamento indisponível → jogar | Aviso de que progresso não será salvo; jogo continua sem alegar persistência | Simular erro de gravação |
   
   - [ ] **Dinheiro/save:** se ainda não existem, M22–M25 ficam bloqueados até decidir o escopo. Um MVP sem economia pode dispensá-los somente removendo promessas, saldo e recompensas da interface.
   - **Script prova sozinho:** contagens, IDs, estados, eventos únicos, prontidão, regras financeiras, persistência e ausência de erros capturados.
   - **Exige humano:** correspondência visual do carro, rodas corretas, som reconhecível e agradável, clareza do carregamento e sensação dos comandos. Detectar sinal de áudio não prova que o som está bom.

3. **Bateria de física — valores, tolerâncias e reprovação**
   - **Convenção:** valores medidos hoje são **referências de regressão**, não comprovação de fidelidade ao carro real. RPM, duração de troca, aderência e suspensão precisam de parâmetros versionados; não há dados suficientes para inventar números reais desses carros.
   - **Regra:** limites abaixo são inclusivos. Fora do intervalo = **reprovado**. Sem referência necessária = **bloqueado**.

   | ID | Caso / procedimento | Aprovação numérica |
   |---|---|---|
   | F01 | E36 original; 10 corridas com entrada idêntica | Cada ET entre **16,63 e 17,31 s**; velocidade na meta entre **143,8 e 149,6 km/h** — ±2% do medido |
   | F02 | Ferrari 458 original; mesmo protocolo | Cada ET entre **13,610 e 14,166 s**; velocidade entre **198,5 e 206,7 km/h** — ±2% |
   | F03 | Audi Quattro; mesmo protocolo | Cada ET entre **16,71 e 17,39 s** — ±2%. Velocidade: **bloqueada até registrar referência** |
   | F04 | Mesma entrada/seed; renderização a 30, 60 e 120 FPS | Diferença entre extremos: **ET ≤0,05 s**, velocidade na meta **≤0,5 km/h**; sem perda de tempo simulado |
   | F05 | Reações programadas de 0,100; 0,300; 0,500 s | Erro de reação **≤0,010 s**. ET contado do movimento inicial à meta: diferença **≤0,02 s** entre ensaios equivalentes |
   | F06 | Cruzar meta com diferentes passos de simulação | Meta em **402,00 ±0,05 m**; erro do instante interpolado **≤0,010 s**. Velocidade capturada nesse instante, não na tela seguinte |
   | F07 | Motor ligado, acelerador zero, transmissão desacoplada ou carro retido; observar 10 s após estabilização | RPM dentro de **±5% de `idleRPM`**; zero apagamentos involuntários |
   | F08 | Aceleração total sem carga até o limitador | Pico **≤`redlineRPM` + 2%**; corte atua até **um passo de física** após atingir limiar; RPM permanece finito |
   | F09 | Forçar 20 trocas de cada par de marchas | Duração efetiva dentro de **±máx.(10 ms, um passo de física)** do `shiftTime` configurado; **zero eventos duplicados** |
   | F10 | Troca em velocidade estável, embreagem travada antes/depois | RPM pós-troca dentro de **±2%** de `RPM_antes × relação_nova/relação_antiga`, descontada a variação medida de velocidade |
   | F11 | Avaliar curva em cada ponto da ficha e entre pontos | Torque nos pontos: erro **≤1%**; interpolação contra função de referência independente: **≤1%**; nenhum `NaN` |
   | F12 | Velocidade constante, sem patinagem e transmissão acoplada | RPM calculada por velocidade, raio dinâmico, marcha e diferencial: erro **≤2%** |
   | F13 | E36 com pneu nominal 205/60 R15 | Diâmetro nominal **0,627 m ±1%**. Raio dinâmico, se diferente, deve ser parâmetro explícito |
   | F14 | Ensaio de tração com `μ`, carga e torque conhecidos, abaixo e acima do limite | Força longitudinal **≤μ × carga normal +2%** no modelo simplificado; torque excedente não vira aceleração ilimitada |
   | F15 | Ensaio de patinagem com demanda de força = **150%** do limite | Indicador de saturação/patinagem ativo em até **dois passos**; valores finitos. Se há dinâmica de roda, escorregamento positivo e maior que no ensaio a **50%** |
   | F16 | Ensaio sem patinagem com demanda = **50%** do limite | Se há dinâmica de roda: `|κ| ≤0,05`, usando `κ=(ωr−v)/máx.(|v|,1 m/s)`; verificar com `v≥5 m/s` |
   | F17 | Transferência longitudinal; fixture `m=1.000 kg`, `a=5 m/s²`, `h=0,5 m`, entre-eixos `L=2,5 m` | Transferência traseira esperada **1.000 N ±5%** por `ΔF=m·a·h/L`; dianteira perde o mesmo valor |
   | F18 | Mesmo fixture; aceleração zero e frenagem | A `a=0`: transferência **0 ±10 N**. A `a=−5`: transferência traseira **−1.000 N ±5%**; soma das cargas = `mg ±1%`; nenhuma carga negativa |
   | F19 | 100 corridas sequenciais e ensaios nos extremos permitidos de RPM/velocidade | **Zero** `NaN`, infinitos, marchas inválidas ou movimento reverso sem comando; **100/100** conclusões válidas |

   - [ ] Se não há dinâmica de roda, F15–F16 não podem validar “patinagem real”: testar saturação de tração e registrar essa limitação.
   - [ ] Se transferência de peso não está implementada, F17–F18 ficam bloqueados. Para um MVP com física simplificada, podem sair do escopo explicitamente; animação de carroceria não comprova transferência física.
   - [ ] Para os outros cinco carros com carroceria 3D: validar ficha, executar F04–F12 aplicáveis e registrar ET/velocidade de referência revisados antes de congelar a versão.
   - **Script prova sozinho:** todos os limites numéricos acima, desde que compare com fórmulas/fixtures independentes. Comparar duas saídas da mesma função não valida a física.
   - **Exige humano:** coerência perceptiva entre aceleração, som, trocas, rodas e carroceria. Fidelidade real exige ficha identificada e dados de desempenho com condições comparáveis; os três tempos fornecidos não bastam.

4. **Bateria de layout/UI — repetir nas duas resoluções**
   
   | ID | Checklist verificável | Critério de aprovação |
   |---|---|---|
   | U01 | Medir área clicável de todos os controles | Meta do MVP: **≥44×44 CSS px** no navegador; tocar centro e quatro bordas aciona o controle certo |
   | U02 | Medir contraste de texto | **≥4,5:1** para texto comum; **≥3:1** para texto grande, a partir de 24 CSS px ou aproximadamente 18,7 CSS px em negrito |
   | U03 | Medir contraste de controles e informação gráfica essencial | **≥3:1** contra cores adjacentes; verde/queimada/seleção também têm texto, símbolo ou forma |
   | U04 | Abrir menu, garagem, pré-corrida e resultado | **Zero** elementos essenciais cortados; **zero** sobreposições não intencionais; rolagem alcança todo conteúdo |
   | U05 | Conferir miniaturas de todos os carros | Imagem contida no cartão; nenhuma invade botão, texto ou cartão vizinho |
   | U06 | Conferir iPhone com notch e indicador inferior | Controles/HUD dentro da área segura; aplicar `env(safe-area-inset-*)`; **zero** áreas de toque sob recortes ou indicador |
   | U07 | Mostrar/recolher barras do Safari; alternar orientação e retornar | Layout recalculado; botão LARGAR e HUD continuam alcançáveis; canvas sem distorção |
   | U08 | Observar HUD durante corrida | Meta interna: números principais **≥24 CSS px**, rótulos **≥14 CSS px**; velocidade, marcha e RPM legíveis sem zoom |
   | U09 | Capturar câmera em largada, meio e meta, nos 8 carros | Carro identificável e trajetória visível; HUD não encobre informação necessária; enquadramento aprovado em retrato |
   | U10 | Exibir nomes longos, maior saldo e resultados extremos válidos | Nenhum texto sobreposto, unidade escondida ou botão deslocado para fora |
   | U11 | Conferir contraste do HUD sobre pista, céu, carro e árvore | Limites de U02–U03 mantidos nos fundos reais; usar painel de apoio quando necessário |
   | U12 | Fazer 10 largadas no iPhone segurando normalmente | **10/10** comandos intencionais reconhecidos; zero acionamentos do controle vizinho |
   
   - **Referências:** 44 pt é a orientação nativa da [Apple para botões](https://developer.apple.com/design/human-interface-guidelines/buttons); **44 CSS px é a meta adotada aqui para a web**, não equivalência universal de unidades. Contraste segue [WCAG 2.2](https://www.w3.org/TR/2023/REC-WCAG22-20231005/). Área segura segue a orientação de [layout da Apple](https://developer.apple.com/design/human-interface-guidelines/layout).
   - **Script prova sozinho:** dimensões DOM, interseções geométricas, overflow, tamanho de fonte, contraste de cores conhecidas e regressão de screenshots.
   - **Exige humano:** enquadramento 3D, leitura em movimento, conforto do polegar, rodas/materiais e comportamento no iPhone real. Auditoria DOM não avalia automaticamente texto desenhado no canvas nem contraste sobre todo fundo 3D.

5. **Critério de saída do MVP — autorização para enviar a um testador**
   - [ ] **Escopo congelado:** catálogo com 21 entradas corretas; conjunto jogável explícito. Todo carro habilitado passa seleção → pré-corrida → corrida → resultado → revanche.
   - [ ] **Mecânica:** todos os casos obrigatórios M01–M25 verdes nas duas plataformas; dispensas de economia documentadas conforme item 2.
   - [ ] **LARGAR:** M02–M04 verdes, incluindo **30/30 ativações válidas por plataforma** e nenhuma corrida duplicada.
   - [ ] **Física:** F01–F13 e F19 verdes onde aplicáveis; tração testada; patinagem e transferência aprovadas ou declaradas fora do escopo. Nenhuma referência obrigatória sem parâmetro.
   - [ ] **Interface:** U01–U12 verdes; câmera aprovada em **390×844**; miniaturas contidas; nenhuma roda ausente/branca acidental nos carros jogáveis.
   - [ ] **Áudio:** motor funciona após gesto no desktop e no iPhone; mute e revanche passam sem áudio duplicado.
   - [ ] **Estabilidade:** **20 corridas completas consecutivas por plataforma**, alternando todos os carros habilitados, sem crash, congelamento, perda de controle, resultado inválido ou perda de save.
   - [ ] **Desempenho no iPhone declarado:** meta proposta de **95% dos intervalos entre frames ≤33,3 ms**, durante corrida após carregamento; nenhuma parada superior a **250 ms**. Medir em três corridas consecutivas.
   - [ ] **Teste externo observado:** uma pessoa que não desenvolveu o jogo consegue abrir, escolher carro, largar, terminar, entender o resultado e repetir **sem instrução verbal**.
   - [ ] **Zero bloqueadores abertos:** falha de largada, pré-corrida omitindo elegíveis, câmera inutilizável, áudio obrigatório ausente, carro jogável sem rodas, corrupção de save ou resultado incorreto impedem envio. Defeitos cosméticos restantes devem estar registrados.
   - [ ] Registrar aprovação da build exata. Essa saída autoriza **teste externo do MVP**; publicação comercial com marcas e modelos reais exige avaliação própria de direitos de uso.
