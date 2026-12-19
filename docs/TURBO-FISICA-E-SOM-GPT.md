warning: Untrusted project-local configuration is disabled. Run `codex exec --trust` to allow project configuration and MCP servers for this and future chats in the project, including MCP commands outside the sandbox. Explicitly untrusted projects must have their trust setting updated first.
Reading additional input from stdin...
OpenAI Codex v0.169.0
--------
workdir: /tmp
model: gpt-6.2-sol
provider: openai
approval: never
sandbox: read-only
reasoning effort: none
reasoning summaries: none
session id: 01a1eca1-7a6f-72d1-a9b1-23e24737c8a6
--------
user
Contexto: jogo web de arrancada (three.js + engine_sim WASM compilado do projeto open source
AngeTheGreat engine_sim). Motor do MVP: Subaru EJ22 turbo 2.2 (Impreza 22B STi), 280 cv @ 6000,
363 Nm @ 3200, 1270 kg, 5 marchas, corte 6800. Prova de 402 m, largada parada, pé no fundo.

MEDIDO NO NOSSO CÓDIGO (não é suposição):
- engine_sim NÃO tem turbocharger no modelo. O plenum de admissão enche a partir de uma
  atmosfera FIXA: `src/intake.cpp:87` e `:93` -> `m_atmosphere.reset(units::pressure(1.0, units::atm),
  units::celcius(25.0), mix)`, com `k_flow = cos(plate*pi/2) * m_inputFlowK`. A condição a montante
  do corpo de borboleta é constante: não existe pressão de sobrealimentação em lugar nenhum.
- Telemetria real já exposta pela nossa ponte C++: `es_air_scfm` (vazão de ar medida), `es_ve`
  (eficiência volumétrica), `es_exhaust_now(i)` (moles no coletor de escape), `es_map_pa`
  (pressão do plenum), `es_rpm`, `es_torque_nm`, `es_curva` (curva de torque medida girando com
  o dinamômetro). A curva de torque do jogo é ESTÁTICA em função do rpm — o carro "turbo" hoje
  não tem atraso, não tem boost, não tem wastegate.
- Som do motor: amostra renderizada do próprio engine_sim (não síntese), 10 pontos de giro em
  loop com cruzamento. Nada de turbo no som.

MINHA HIPÓTESE (a) — física de verdade, não multiplicador no torque:
1. Patch de 3 linhas no `Intake`: pressão e temperatura A MONTANTE passam a ser variáveis
   (saída do compressor/intercooler) em vez de 1 atm / 25 C constantes.
2. Modelo de turbo em JS, integrado no dt do jogo: J_tc * dω/dt = (P_turbina − P_compressor)/ω,
   com mapa de compressor, wastegate por pressão alvo, BOV no pé fora e intercooler.
3. Realimentação física: boost -> mais ar no plenum -> mais combustível -> mais torque ->
   mais vazão de escape -> mais turbina. Nada de "curva vezes 1,4".

PERGUNTAS (a):
1) É isso mesmo? Ou eu não estou visualizando algo? Onde esse modelo quebra na arrancada real
   (402 m, 5 marchas, pé no fundo o tempo todo)? O que vai desviar do carro real?
2) Você iria por essa mesma rota e para essa mesma solução? Se não, o que faria diferente e por quê?
3) Tabela de parâmetros que VOCÊ usaria para um EJ22 turbo de 280 cv / 363 Nm: inércia do eixo
   J_tc, diâmetro do compressor, eficiências de compressor e turbina, vazão de wastegate,
   pressão máxima (bar), rpm de threshold, rpm de boost pleno, tempo de spool. Número + unidade +
   faixa típica, e como calibrar contra os dois pontos medidos (363 Nm @ 3200 e 280 cv @ 6000).
4) Que testes eu rodo para PROVAR que o modelo está certo e não que só "parece turbo":
   0-100, 402 m, tempo de spool em 3ª, queda de boost na troca de marcha — com número esperado.

PERGUNTAS (b) — som. Pedido literal do dono: "o som da turbina enchendo quando o carro é forte,
aquele apito quando solta o acelerador".
5) Que camadas compõem o som de turbo de arrancada e em que faixa de frequência / duração cada uma?
   Detalhe: o blade-passing tone de um compressor real (8-11 pás x 100-200 mil rpm de eixo) cai em
   ~27 kHz, inaudível. Qual é então o tom audível que as pessoas reconhecem como "apito de turbo",
   e como ele deve varrer em frequência conforme o eixo acelera?
6) O "stututu" no pé fora é surge do compressor. Como modelar isso em Web Audio (taxa, envelope,
   banda, quantos eventos por soltada)?
7) O que separa um turbo convincente de "dentista" ou "aspirador de pó"? O dono já reprovou os dois.

Formato da resposta: tabelas com número e unidade (sem prosa), depois ordem de implementação por
custo/benefício em horas. Se alguma premissa minha estiver errada, diga qual e o que medir.
codex
Vou verificar fontes primárias para separar os dados do 22B das estimativas que precisam ser calibradas na simulação.
web search: 
web search: Subaru 22B STI 280 363 3200 1270 official Subaru 22B quarter mile 0 100 Car and Driver test ...
web search: 
web search: turbocharger rotor moment inertia kg m2 1e-5 measured automotive GT1548 turbocharger model inertia shaft experimental ...
codex
| Decisão | Aplicação no MVP |
|---|---|
| Física | **Eu seguiria a rota física.** O patch no `Intake` é a interface para impor pressão absoluta e temperatura a montante da borboleta. O turbo fecha o balanço de massa e energia fora do `Intake`. |
| Som | **Eu entregaria primeiro o assobio sob carga e a descarga na soltada.** Para o pedido do dono, usaria uma válvula de recirculação como referência e reservaria o `stututu` para uma configuração que entre em surge ou para uma gravação que confirme esse efeito. |
| Referência | Os valores de turbo abaixo são **sementes de calibração** para o MVP. Os dois pontos de torque fixam alvos de regime permanente. Spool, comportamento nas trocas e som exigem medições próprias. |

### (a) Física e pontos de falha

| Componente | Implementação | Premissa a corrigir ou grandeza a medir |
|---|---|---|
| Compressor e admissão | Mapa com rotação e vazão corrigidas conforme a convenção do fabricante. Resolver a vazão do compressor contra a pressão do volume entre compressor e borboleta. Integrar `dm/dt = ṁ_comp − ṁ_borboleta − ṁ_recirc`. Aplicar a temperatura após o intercooler e a pressão desse volume no `Intake`. | O reset do reservatório permite impor pressão e temperatura e fornece ar enquanto houver diferencial de pressão. Exportar a **vazão mássica assinada na borboleta** para debitar exatamente essa massa do volume. Usar `es_air_scfm` como conferência após confirmar ponto de medição, condições de referência e filtragem. |
| Turbina e wastegate | Usar um coletor com pressão e temperatura médias. Dividir o escape entre turbina e wastegate em função das áreas efetivas e da razão de pressões. Calcular potência da turbina pela vazão que passa pelo rotor e pela queda de entalpia. Realimentar a contrapressão no motor quando a interface permitir. | `es_exhaust_now(i)` mede estoque em mol. A derivada desse estoque mede **acúmulo líquido**. Exportar vazão mássica, pressão e temperatura **antes** da turbina e medir ou estimar a pressão depois dela. Sem contrapressão no motor, o erro aparece em bombeamento, gases residuais, VE e torque. |
| Eixo e integração | Integrar `E = ½Jω²` com `dE/dt = P_turbina − P_compressor − P_perdas`. Usar modelo de baixo giro compatível com os limites do mapa e passo fixo inicial de **1 ms**, com o motor em seus subpassos internos. JS é suficiente se a ponte sincronizar por tempo simulado. Se o WASM só aceitar atualização por quadro, mover o acoplamento para C++. | A equação proposta vale para `ω > 0`. A forma em energia elimina a divisão por `ω`. Medir convergência a **0,5 ms** e repetir com renderização a **30, 60 e 144 Hz**. |
| Combustão e transmissão | Alimentar combustível pela massa de ar admitida e pelo alvo de lambda. Aplicar o torque médio por ciclo do motor à transmissão, com embreagem, perdas e aderência AWD. Conservar a curva estática como referência de dinamômetro. | Confirmar que ar adicional produz combustível adicional no modelo e medir `λ`, avanço, temperatura de admissão e torque. Acerto de mistura, ignição e proteção contra detonação desloca a relação entre MAP e torque. |
| Largada e trocas | Simular o estado do eixo antes da largada e o que acontece com borboleta, embreagem e combustão durante cada troca. A válvula de recirculação responde ao diferencial de pressão. A wastegate regula a energia entregue à turbina sob carga. | Pé no fundo descreve o comando do jogador. Uma troca com fechamento de borboleta, uma com corte de ignição e uma com borboleta aberta produzem transientes diferentes. Medir RPM e boost pré-largada, duração da troca, MAP, pressão pré-borboleta e RPM do eixo. A passagem de **402 m** pode terminar antes da 5ª, conforme relações, pneus e estratégia de troca. |

### Parâmetros iniciais

| Parâmetro | Valor inicial | Faixa inicial de exploração ou condição |
|---|---:|---|
| Inércia total do conjunto rotativo `J_tc` | **2,0 × 10⁻⁵ kg·m²** | **1,0–4,0 × 10⁻⁵ kg·m²**. Ordem de grandeza de rotores publicados. Ajustar com transiente após calibrar vazões e perdas. [Medição de inércia de rotor](https://www.jstage.jst.go.jp/article/ijfms/16/3/16_242/_pdf/-char/en) · [Ensaio e escalonamento de um GT1548](https://bura.brunel.ac.uk/bitstream/2438/21739/1/FullText.pdf) |
| Compressor, indutor / exdutor | **46 / 60 mm** | **42–47 / 54–60 mm** como faixa para seleção de mapa. Usaria o GT2560R **46/60 mm** como primeiro mapa substituto, validando margem de surge e choke nos dois pontos. [Mapa e dimensões Garrett GT2560R](https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/gt2560r/) |
| Eficiência isentrópica do compressor | **0,72** | **0,60–0,77** nos pontos úteis como faixa preliminar. Interpolar no mapa. [Mapa Garrett](https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/gt2560r/) |
| Eficiência isentrópica da turbina | **0,65** | **0,55–0,72** como faixa preliminar. Ajustar junto com vazão corrigida, contrapressão e temperatura. [Catálogo técnico Garrett](https://www.garrettmotion.com/wp-content/uploads/2018/05/Catalog-Volume-8_digital.pdf) |
| Wastegate totalmente aberta | **0,055 kg/s** | **0,03–0,08 kg/s** a **2,2 bar(a)** antes da válvula, **1,1 bar(a)** depois e **950 K**. Equivale a `CdA` inicial de cerca de **200 mm²**. Implementar como orifício compressível, com vazão variável. |
| Pressão máxima inicial no plenum | **1,0 bar(g)** | **0,8–1,2 bar(g)** para explorar. A **1,0 bar(a)** ambiente, o ponto inicial equivale a **2,0 bar(a)** no plenum. A razão de pressão do compressor inclui as perdas entre sua entrada e o plenum. |
| Alvo de boost a 6.000 rpm | **0,85 bar(g)** | **0,7–1,1 bar(g)** como ponto de partida. Ajustar depois de conferir vazão, temperatura, mistura e contrapressão. |
| Volume efetivo de carga / efetividade do intercooler | **4 L / 0,70** | **2–6 L / 0,55–0,80**. Medir volume ou resposta de pressão, temperaturas e perda de carga. A efetividade é um primeiro ajuste para uma puxada com condição térmica inicial definida. |
| Threshold | **2.400 rpm** | **2.000–2.800 rpm**, definido como **+0,10 bar(g)** no plenum, em WOT estabilizado no dinamômetro. |
| Boost pleno | **3.200 rpm** | **2.800–3.600 rpm**, primeira rotação que sustenta **90%** do alvo de pico em WOT estabilizado. Numa puxada em marcha, o cruzamento depende da taxa de subida do giro. |
| Spool | **0,8 s** | **0,5–1,2 s**, do comando WOT até **90%** do boost estabilizado, em dinamômetro travado a **3.000 rpm**, vindo de carga parcial estabilizada com MAP de **0,7 bar(a)**. Meta exploratória do MVP. |

| Ponto de calibração | Alvo no virabrequim | Vazão inicial para cruzar com o mapa |
|---|---:|---:|
| **3.200 rpm** | **363 N·m**, **121,6 kW**, **20,6 bar** de BMEP | **0,10–0,12 kg/s** de ar, cerca de **13–16 lb/min** antes da correção do mapa |
| **6.000 rpm** | **280 cv = 205,9 kW = 327,8 N·m**, **18,6 bar** de BMEP | **0,17–0,20 kg/s** de ar, cerca de **22–26 lb/min** antes da correção do mapa |

| Sequência de calibração | Critério |
|---|---|
| 1. Caracterizar o motor | No dinamômetro, impor `P/T` de admissão e varrer torque e vazão em cada RPM. As faixas de vazão acima são estimativas para **2,212 L**, VE perto de **0,9** e carga resfriada perto de **320 K**. Substituir por vazão medida no modelo. |
| 2. Fechar os dois pontos estáveis | Encontrar MAP e temperatura que entreguem **363** e **327,8 N·m**, com `λ`, avanço e contrapressão coerentes. Conferir equilíbrio de potência no eixo, posição da wastegate e ambos os pontos dentro do mapa. Meta interna inicial de torque **±2%**. |
| 3. Separar as medições | Usar `P/T`, vazões, `λ` e contrapressão em regime para calibrar motor e mapas. Usar `N_tc(t)` e `MAP(t)` em degrau e troca para ajustar `J_tc`, volume e válvulas. Dois pontos de torque deixam esses parâmetros indeterminados. |

### Testes e números esperados

| Teste | Número esperado | Critério e protocolo |
|---|---:|---|
| **0–100 km/h** | **4,8–5,3 s**, referência aproximada | A *Car and Driver* mediu **4,7 s a 60 mph**, que equivalem a **96,6 km/h**. A faixa de 0–100 é inferida. Registrar largada, rollout, aderência, RPM de saída e troca perto da velocidade-alvo. [Teste instrumentado do 22B](https://www.caranddriver.com/reviews/a15140145/subaru-impreza-22b-sti-archived-test-review/) |
| **402 m** | **13,5 s a 162,5 km/h** no ensaio publicado | Faixa de comparação inicial do MVP **13,2–13,8 s a 158–167 km/h**, com protocolo de largada equivalente. Comparar tempo e velocidade final conjuntamente. Registrar parciais para localizar erro de largada ou de potência sob carga. [Teste instrumentado do 22B](https://www.caranddriver.com/reviews/a15140145/subaru-impreza-22b-sti-archived-test-review/) |
| **Spool em 3ª** | **0,5–1,2 s** como hipótese inicial | Iniciar em pista plana a **2.500 rpm**, com MAP de **0,7 bar(a)** estabilizado antes do degrau. Medir até **+0,90 bar(g)** no plenum, além do RPM de cruzamento. Registrar a subida de RPM. Validar com log real no mesmo protocolo, separado do teste a RPM fixo. |
| **Troca 2ª → 3ª com fechamento de borboleta** | Com **250–350 ms** de fechamento e cerca de **+1,0 bar(g)** inicial, hipótese de queda de **0,8–1,4 bar** no MAP e recuperação em **0,2–0,6 s** após reabrir | Medir o mínimo do MAP, o mínimo pré-borboleta, o RPM mínimo do eixo e o tempo até **90%** do alvo pós-troca. O MAP pode entrar em vácuo enquanto o eixo ainda gira rápido. Repetir com a estratégia WOT real do jogo e comparar com log equivalente. |
| **Conservação e independência do render** | Erro acumulado de massa e energia do subsistema **<1%** das respectivas grandezas transferidas. Variação no ET e no tempo de spool **<1%** ao reduzir o passo de **1,0 para 0,5 ms** | Testar acionamento de wastegate, soltada com recirculação, retorno a WOT e operação perto dos limites do mapa. Repetir passagens idênticas a **30/60/144 Hz**. |
| **Validação fora do ajuste** | Metas iniciais contra log real de **≤0,1 bar** de erro médio absoluto de MAP sob carga, **≤0,15 s** nos marcos de spool e recuperação, **≤10%** em rotação do eixo se instrumentada | Ajustar com um degrau e uma marcha. Validar com outra marcha e outra condição inicial. Tempos de pista aferem o carro completo. Pressão, vazão e rotação do eixo aferem o turbo. |

### (b) Som

| Camada | Frequência e duração | Controle no jogo |
|---|---|---|
| Assobio sob carga | Primeira ordem de eixo `N_tc/60`, **1,67–3,33 kHz** a **100–200 mil rpm**. Segunda ordem opcional em **3,33–6,67 kHz**. Subida audível inicial de **0,3–1,2 s**, conforme o transiente. | Usar a primeira ordem como hipótese de design e varrer com o **eixo**. A amplitude segue carga do compressor, vazão e ganho da perspectiva. Testar a segunda ordem em **−12 a −20 dB** em relação à primeira, ou deixá-la fora conforme a gravação. Um assobio real também pode incluir ressonâncias de duto, identificáveis no espectrograma por traços que ficam na mesma frequência enquanto o eixo acelera. [Medições de ordens e ruído de compressor](https://mae.osu.edu/media/document/2021-12-03/j91.pdf) |
| Passagem das pás | **13,3–36,7 kHz** para **8–11 pás × 100–200 mil rpm**. **26,7 kHz** é o caso de **10 pás a 160 mil rpm**. | Há uma região audível no extremo inferior. Para o MVP, omitir a camada explícita e usar ordens baixas e textura acústica. Na gravação, cruzar a frequência com RPM do eixo e número efetivo de pás e divisores antes de atribuir a origem. [Medição de blade-pass](https://mae.osu.edu/media/document/2024-01-09/circumferential-variation-noise-blade-pass-frequency-turbocharger-compressor-ported-shroud.pdf) |
| Sopro sob carga | Banda de design **1,5–7 kHz**, com nível baixo e duração da fase sob carga. Estudos registraram bandas dominantes diferentes por conjunto, incluindo **5–7 kHz** em motor a gasolina. | Usar textura gravada ou ruído filtrado com ganho dependente da vazão e da razão de pressão. Equalizar no contexto dos dez loops do motor. [Medições de whoosh](https://mae.osu.edu/media/document/2021-12-03/j91.pdf) |
| Descarga na soltada | Banda inicial **0,8–6 kHz**, ataque **5–20 ms**, cauda **80–250 ms**, **1 evento** por abertura. | Amostra curta de recirculação ou descarga. Disparar pela abertura da válvula com diferencial de pressão, escalando pelo fluxo de descarga. Para o “apito” pedido, escolher uma gravação que tenha um componente tonal curto junto do sopro. |
| Flutter de surge, opcional | Começar em **12–16 pulsos/s**, explorar **8–20 Hz**. Banda audível do burst **0,35–3 kHz**, **3–5 pulsos** em aproximadamente **0,2–0,4 s**. | A taxa é a modulação dos bursts. Ensaios mediram modos perto de **5–21 Hz** em circuitos distintos. Usar o lado instável do mapa com pressão de carga ainda presente e recirculação insuficiente como condição de entrada. Um mapa estacionário com linha de surge permite detectar o risco. Para reproduzir a oscilação física, adicionar inércia do fluxo e curva que admita reversão. [Ensaio de surge em bancada](https://mae.osu.edu/media/document/2021-12-03/j89.pdf) · [Medições com compressores de produção](https://spiral.imperial.ac.uk/entities/publication/71a9a92a-c234-41fb-a011-c80efc86d5ec) |

| Web Audio | Ajuste inicial | Como identificar o defeito |
|---|---|---|
| Tom contínuo | Um `OscillatorNode` ou loop tonal com fase contínua. Suavizar frequência e ganho em **20–50 ms**. Começar com o tom **15–25 dB** abaixo do RMS do motor sob carga, no mesmo bus e janela de medição. | **Dentista** aparece quando um tom estreito domina e mantém brilho e volume ao variar a carga. Em A/B, igualar o volume geral e conferir se o tom emerge perto do boost e recua quando o fluxo cai. |
| Sopro contínuo | `AudioBufferSourceNode` em loop ou textura gravada, `BiquadFilterNode` e `GainNode`. Modular por carga com rampas de **20–50 ms**. | **Aspirador** aparece quando o sopro fica alto e constante e o som sobe junto com o RPM do motor. Fazer duas passagens pelo mesmo RPM, uma sem carga e outra em spool. O turbo deve soar diferente. |
| Soltada e flutter | Agendar em `AudioContext.currentTime`. Para flutter, usar bursts curtos filtrados com ataque **3–8 ms**, cauda **20–50 ms**, espaçamento variando cerca de **±10%** e redução de **3–5 dB** a cada pulso. Encerrar se a válvula aliviar a pressão ou o ponto voltar à região estável. | Testar **zero eventos** numa soltada fora de boost, **uma descarga** com a recirculação operando, e flutter somente na condição configurada. Usar o mesmo log de pilotagem para comparar versões com o dono. |

### Ordem de implementação por custo-benefício

| Ordem | Entrega | Horas |
|---:|---|---:|
| 1 | Fazer o pass de áudio com assobio, sopro e amostra de descarga. Usar sinais provisórios de carga e soltada para A/B com o dono. | **3–5 h** |
| 2 | Instrumentar a ponte e o dinamômetro. Confirmar torque e combustível sob `P/T` impostos, exportar fluxo na borboleta e fluxo/`P/T` de escape, gravar a passagem atual. | **4–8 h** |
| 3 | Implementar acoplamento em passo fixo, balanço no eixo, mapas, volume de carga, intercooler e contrapressão. | **10–18 h** |
| 4 | Implementar wastegate e recirculação, ajustar os dois pontos estáveis e ligar o áudio aos estados físicos. | **6–10 h** |
| 5 | Acertar largada e trocas, rodar convergência e validar em dinamômetro e pista. Comparar transientes com logs reais quando disponíveis. | **6–12 h** |
| 6 | Implementar flutter opcional se a referência sonora justificar. Começar pelo efeito de áudio condicionado ao ponto de operação. | **2–4 h** |
| | **Total do MVP base** | **29–53 h**, mais **2–4 h** de flutter opcional. Estimativa para um desenvolvedor com ponte e dinamômetro funcionais, sem incluir aquisição de logs ou gravações. |
tokens used
20,489
| Decisão | Aplicação no MVP |
|---|---|
| Física | **Eu seguiria a rota física.** O patch no `Intake` é a interface para impor pressão absoluta e temperatura a montante da borboleta. O turbo fecha o balanço de massa e energia fora do `Intake`. |
| Som | **Eu entregaria primeiro o assobio sob carga e a descarga na soltada.** Para o pedido do dono, usaria uma válvula de recirculação como referência e reservaria o `stututu` para uma configuração que entre em surge ou para uma gravação que confirme esse efeito. |
| Referência | Os valores de turbo abaixo são **sementes de calibração** para o MVP. Os dois pontos de torque fixam alvos de regime permanente. Spool, comportamento nas trocas e som exigem medições próprias. |

### (a) Física e pontos de falha

| Componente | Implementação | Premissa a corrigir ou grandeza a medir |
|---|---|---|
| Compressor e admissão | Mapa com rotação e vazão corrigidas conforme a convenção do fabricante. Resolver a vazão do compressor contra a pressão do volume entre compressor e borboleta. Integrar `dm/dt = ṁ_comp − ṁ_borboleta − ṁ_recirc`. Aplicar a temperatura após o intercooler e a pressão desse volume no `Intake`. | O reset do reservatório permite impor pressão e temperatura e fornece ar enquanto houver diferencial de pressão. Exportar a **vazão mássica assinada na borboleta** para debitar exatamente essa massa do volume. Usar `es_air_scfm` como conferência após confirmar ponto de medição, condições de referência e filtragem. |
| Turbina e wastegate | Usar um coletor com pressão e temperatura médias. Dividir o escape entre turbina e wastegate em função das áreas efetivas e da razão de pressões. Calcular potência da turbina pela vazão que passa pelo rotor e pela queda de entalpia. Realimentar a contrapressão no motor quando a interface permitir. | `es_exhaust_now(i)` mede estoque em mol. A derivada desse estoque mede **acúmulo líquido**. Exportar vazão mássica, pressão e temperatura **antes** da turbina e medir ou estimar a pressão depois dela. Sem contrapressão no motor, o erro aparece em bombeamento, gases residuais, VE e torque. |
| Eixo e integração | Integrar `E = ½Jω²` com `dE/dt = P_turbina − P_compressor − P_perdas`. Usar modelo de baixo giro compatível com os limites do mapa e passo fixo inicial de **1 ms**, com o motor em seus subpassos internos. JS é suficiente se a ponte sincronizar por tempo simulado. Se o WASM só aceitar atualização por quadro, mover o acoplamento para C++. | A equação proposta vale para `ω > 0`. A forma em energia elimina a divisão por `ω`. Medir convergência a **0,5 ms** e repetir com renderização a **30, 60 e 144 Hz**. |
| Combustão e transmissão | Alimentar combustível pela massa de ar admitida e pelo alvo de lambda. Aplicar o torque médio por ciclo do motor à transmissão, com embreagem, perdas e aderência AWD. Conservar a curva estática como referência de dinamômetro. | Confirmar que ar adicional produz combustível adicional no modelo e medir `λ`, avanço, temperatura de admissão e torque. Acerto de mistura, ignição e proteção contra detonação desloca a relação entre MAP e torque. |
| Largada e trocas | Simular o estado do eixo antes da largada e o que acontece com borboleta, embreagem e combustão durante cada troca. A válvula de recirculação responde ao diferencial de pressão. A wastegate regula a energia entregue à turbina sob carga. | Pé no fundo descreve o comando do jogador. Uma troca com fechamento de borboleta, uma com corte de ignição e uma com borboleta aberta produzem transientes diferentes. Medir RPM e boost pré-largada, duração da troca, MAP, pressão pré-borboleta e RPM do eixo. A passagem de **402 m** pode terminar antes da 5ª, conforme relações, pneus e estratégia de troca. |

### Parâmetros iniciais

| Parâmetro | Valor inicial | Faixa inicial de exploração ou condição |
|---|---:|---|
| Inércia total do conjunto rotativo `J_tc` | **2,0 × 10⁻⁵ kg·m²** | **1,0–4,0 × 10⁻⁵ kg·m²**. Ordem de grandeza de rotores publicados. Ajustar com transiente após calibrar vazões e perdas. [Medição de inércia de rotor](https://www.jstage.jst.go.jp/article/ijfms/16/3/16_242/_pdf/-char/en) · [Ensaio e escalonamento de um GT1548](https://bura.brunel.ac.uk/bitstream/2438/21739/1/FullText.pdf) |
| Compressor, indutor / exdutor | **46 / 60 mm** | **42–47 / 54–60 mm** como faixa para seleção de mapa. Usaria o GT2560R **46/60 mm** como primeiro mapa substituto, validando margem de surge e choke nos dois pontos. [Mapa e dimensões Garrett GT2560R](https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/gt2560r/) |
| Eficiência isentrópica do compressor | **0,72** | **0,60–0,77** nos pontos úteis como faixa preliminar. Interpolar no mapa. [Mapa Garrett](https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/gt2560r/) |
| Eficiência isentrópica da turbina | **0,65** | **0,55–0,72** como faixa preliminar. Ajustar junto com vazão corrigida, contrapressão e temperatura. [Catálogo técnico Garrett](https://www.garrettmotion.com/wp-content/uploads/2018/05/Catalog-Volume-8_digital.pdf) |
| Wastegate totalmente aberta | **0,055 kg/s** | **0,03–0,08 kg/s** a **2,2 bar(a)** antes da válvula, **1,1 bar(a)** depois e **950 K**. Equivale a `CdA` inicial de cerca de **200 mm²**. Implementar como orifício compressível, com vazão variável. |
| Pressão máxima inicial no plenum | **1,0 bar(g)** | **0,8–1,2 bar(g)** para explorar. A **1,0 bar(a)** ambiente, o ponto inicial equivale a **2,0 bar(a)** no plenum. A razão de pressão do compressor inclui as perdas entre sua entrada e o plenum. |
| Alvo de boost a 6.000 rpm | **0,85 bar(g)** | **0,7–1,1 bar(g)** como ponto de partida. Ajustar depois de conferir vazão, temperatura, mistura e contrapressão. |
| Volume efetivo de carga / efetividade do intercooler | **4 L / 0,70** | **2–6 L / 0,55–0,80**. Medir volume ou resposta de pressão, temperaturas e perda de carga. A efetividade é um primeiro ajuste para uma puxada com condição térmica inicial definida. |
| Threshold | **2.400 rpm** | **2.000–2.800 rpm**, definido como **+0,10 bar(g)** no plenum, em WOT estabilizado no dinamômetro. |
| Boost pleno | **3.200 rpm** | **2.800–3.600 rpm**, primeira rotação que sustenta **90%** do alvo de pico em WOT estabilizado. Numa puxada em marcha, o cruzamento depende da taxa de subida do giro. |
| Spool | **0,8 s** | **0,5–1,2 s**, do comando WOT até **90%** do boost estabilizado, em dinamômetro travado a **3.000 rpm**, vindo de carga parcial estabilizada com MAP de **0,7 bar(a)**. Meta exploratória do MVP. |

| Ponto de calibração | Alvo no virabrequim | Vazão inicial para cruzar com o mapa |
|---|---:|---:|
| **3.200 rpm** | **363 N·m**, **121,6 kW**, **20,6 bar** de BMEP | **0,10–0,12 kg/s** de ar, cerca de **13–16 lb/min** antes da correção do mapa |
| **6.000 rpm** | **280 cv = 205,9 kW = 327,8 N·m**, **18,6 bar** de BMEP | **0,17–0,20 kg/s** de ar, cerca de **22–26 lb/min** antes da correção do mapa |

| Sequência de calibração | Critério |
|---|---|
| 1. Caracterizar o motor | No dinamômetro, impor `P/T` de admissão e varrer torque e vazão em cada RPM. As faixas de vazão acima são estimativas para **2,212 L**, VE perto de **0,9** e carga resfriada perto de **320 K**. Substituir por vazão medida no modelo. |
| 2. Fechar os dois pontos estáveis | Encontrar MAP e temperatura que entreguem **363** e **327,8 N·m**, com `λ`, avanço e contrapressão coerentes. Conferir equilíbrio de potência no eixo, posição da wastegate e ambos os pontos dentro do mapa. Meta interna inicial de torque **±2%**. |
| 3. Separar as medições | Usar `P/T`, vazões, `λ` e contrapressão em regime para calibrar motor e mapas. Usar `N_tc(t)` e `MAP(t)` em degrau e troca para ajustar `J_tc`, volume e válvulas. Dois pontos de torque deixam esses parâmetros indeterminados. |

### Testes e números esperados

| Teste | Número esperado | Critério e protocolo |
|---|---:|---|
| **0–100 km/h** | **4,8–5,3 s**, referência aproximada | A *Car and Driver* mediu **4,7 s a 60 mph**, que equivalem a **96,6 km/h**. A faixa de 0–100 é inferida. Registrar largada, rollout, aderência, RPM de saída e troca perto da velocidade-alvo. [Teste instrumentado do 22B](https://www.caranddriver.com/reviews/a15140145/subaru-impreza-22b-sti-archived-test-review/) |
| **402 m** | **13,5 s a 162,5 km/h** no ensaio publicado | Faixa de comparação inicial do MVP **13,2–13,8 s a 158–167 km/h**, com protocolo de largada equivalente. Comparar tempo e velocidade final conjuntamente. Registrar parciais para localizar erro de largada ou de potência sob carga. [Teste instrumentado do 22B](https://www.caranddriver.com/reviews/a15140145/subaru-impreza-22b-sti-archived-test-review/) |
| **Spool em 3ª** | **0,5–1,2 s** como hipótese inicial | Iniciar em pista plana a **2.500 rpm**, com MAP de **0,7 bar(a)** estabilizado antes do degrau. Medir até **+0,90 bar(g)** no plenum, além do RPM de cruzamento. Registrar a subida de RPM. Validar com log real no mesmo protocolo, separado do teste a RPM fixo. |
| **Troca 2ª → 3ª com fechamento de borboleta** | Com **250–350 ms** de fechamento e cerca de **+1,0 bar(g)** inicial, hipótese de queda de **0,8–1,4 bar** no MAP e recuperação em **0,2–0,6 s** após reabrir | Medir o mínimo do MAP, o mínimo pré-borboleta, o RPM mínimo do eixo e o tempo até **90%** do alvo pós-troca. O MAP pode entrar em vácuo enquanto o eixo ainda gira rápido. Repetir com a estratégia WOT real do jogo e comparar com log equivalente. |
| **Conservação e independência do render** | Erro acumulado de massa e energia do subsistema **<1%** das respectivas grandezas transferidas. Variação no ET e no tempo de spool **<1%** ao reduzir o passo de **1,0 para 0,5 ms** | Testar acionamento de wastegate, soltada com recirculação, retorno a WOT e operação perto dos limites do mapa. Repetir passagens idênticas a **30/60/144 Hz**. |
| **Validação fora do ajuste** | Metas iniciais contra log real de **≤0,1 bar** de erro médio absoluto de MAP sob carga, **≤0,15 s** nos marcos de spool e recuperação, **≤10%** em rotação do eixo se instrumentada | Ajustar com um degrau e uma marcha. Validar com outra marcha e outra condição inicial. Tempos de pista aferem o carro completo. Pressão, vazão e rotação do eixo aferem o turbo. |

### (b) Som

| Camada | Frequência e duração | Controle no jogo |
|---|---|---|
| Assobio sob carga | Primeira ordem de eixo `N_tc/60`, **1,67–3,33 kHz** a **100–200 mil rpm**. Segunda ordem opcional em **3,33–6,67 kHz**. Subida audível inicial de **0,3–1,2 s**, conforme o transiente. | Usar a primeira ordem como hipótese de design e varrer com o **eixo**. A amplitude segue carga do compressor, vazão e ganho da perspectiva. Testar a segunda ordem em **−12 a −20 dB** em relação à primeira, ou deixá-la fora conforme a gravação. Um assobio real também pode incluir ressonâncias de duto, identificáveis no espectrograma por traços que ficam na mesma frequência enquanto o eixo acelera. [Medições de ordens e ruído de compressor](https://mae.osu.edu/media/document/2021-12-03/j91.pdf) |
| Passagem das pás | **13,3–36,7 kHz** para **8–11 pás × 100–200 mil rpm**. **26,7 kHz** é o caso de **10 pás a 160 mil rpm**. | Há uma região audível no extremo inferior. Para o MVP, omitir a camada explícita e usar ordens baixas e textura acústica. Na gravação, cruzar a frequência com RPM do eixo e número efetivo de pás e divisores antes de atribuir a origem. [Medição de blade-pass](https://mae.osu.edu/media/document/2024-01-09/circumferential-variation-noise-blade-pass-frequency-turbocharger-compressor-ported-shroud.pdf) |
| Sopro sob carga | Banda de design **1,5–7 kHz**, com nível baixo e duração da fase sob carga. Estudos registraram bandas dominantes diferentes por conjunto, incluindo **5–7 kHz** em motor a gasolina. | Usar textura gravada ou ruído filtrado com ganho dependente da vazão e da razão de pressão. Equalizar no contexto dos dez loops do motor. [Medições de whoosh](https://mae.osu.edu/media/document/2021-12-03/j91.pdf) |
| Descarga na soltada | Banda inicial **0,8–6 kHz**, ataque **5–20 ms**, cauda **80–250 ms**, **1 evento** por abertura. | Amostra curta de recirculação ou descarga. Disparar pela abertura da válvula com diferencial de pressão, escalando pelo fluxo de descarga. Para o “apito” pedido, escolher uma gravação que tenha um componente tonal curto junto do sopro. |
| Flutter de surge, opcional | Começar em **12–16 pulsos/s**, explorar **8–20 Hz**. Banda audível do burst **0,35–3 kHz**, **3–5 pulsos** em aproximadamente **0,2–0,4 s**. | A taxa é a modulação dos bursts. Ensaios mediram modos perto de **5–21 Hz** em circuitos distintos. Usar o lado instável do mapa com pressão de carga ainda presente e recirculação insuficiente como condição de entrada. Um mapa estacionário com linha de surge permite detectar o risco. Para reproduzir a oscilação física, adicionar inércia do fluxo e curva que admita reversão. [Ensaio de surge em bancada](https://mae.osu.edu/media/document/2021-12-03/j89.pdf) · [Medições com compressores de produção](https://spiral.imperial.ac.uk/entities/publication/71a9a92a-c234-41fb-a011-c80efc86d5ec) |

| Web Audio | Ajuste inicial | Como identificar o defeito |
|---|---|---|
| Tom contínuo | Um `OscillatorNode` ou loop tonal com fase contínua. Suavizar frequência e ganho em **20–50 ms**. Começar com o tom **15–25 dB** abaixo do RMS do motor sob carga, no mesmo bus e janela de medição. | **Dentista** aparece quando um tom estreito domina e mantém brilho e volume ao variar a carga. Em A/B, igualar o volume geral e conferir se o tom emerge perto do boost e recua quando o fluxo cai. |
| Sopro contínuo | `AudioBufferSourceNode` em loop ou textura gravada, `BiquadFilterNode` e `GainNode`. Modular por carga com rampas de **20–50 ms**. | **Aspirador** aparece quando o sopro fica alto e constante e o som sobe junto com o RPM do motor. Fazer duas passagens pelo mesmo RPM, uma sem carga e outra em spool. O turbo deve soar diferente. |
| Soltada e flutter | Agendar em `AudioContext.currentTime`. Para flutter, usar bursts curtos filtrados com ataque **3–8 ms**, cauda **20–50 ms**, espaçamento variando cerca de **±10%** e redução de **3–5 dB** a cada pulso. Encerrar se a válvula aliviar a pressão ou o ponto voltar à região estável. | Testar **zero eventos** numa soltada fora de boost, **uma descarga** com a recirculação operando, e flutter somente na condição configurada. Usar o mesmo log de pilotagem para comparar versões com o dono. |

### Ordem de implementação por custo-benefício

| Ordem | Entrega | Horas |
|---:|---|---:|
| 1 | Fazer o pass de áudio com assobio, sopro e amostra de descarga. Usar sinais provisórios de carga e soltada para A/B com o dono. | **3–5 h** |
| 2 | Instrumentar a ponte e o dinamômetro. Confirmar torque e combustível sob `P/T` impostos, exportar fluxo na borboleta e fluxo/`P/T` de escape, gravar a passagem atual. | **4–8 h** |
| 3 | Implementar acoplamento em passo fixo, balanço no eixo, mapas, volume de carga, intercooler e contrapressão. | **10–18 h** |
| 4 | Implementar wastegate e recirculação, ajustar os dois pontos estáveis e ligar o áudio aos estados físicos. | **6–10 h** |
| 5 | Acertar largada e trocas, rodar convergência e validar em dinamômetro e pista. Comparar transientes com logs reais quando disponíveis. | **6–12 h** |
| 6 | Implementar flutter opcional se a referência sonora justificar. Começar pelo efeito de áudio condicionado ao ponto de operação. | **2–4 h** |
| | **Total do MVP base** | **29–53 h**, mais **2–4 h** de flutter opcional. Estimativa para um desenvolvedor com ponte e dinamômetro funcionais, sem incluir aquisição de logs ou gravações. |
