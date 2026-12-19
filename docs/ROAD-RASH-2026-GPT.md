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
session id: 01a20890-0385-7a31-abf1-1d2f40d67940
--------
user
Contexto medido (não invente; use estes números):

Jogo web 3D de arrancada/estrada, three.js, servido em bancada.listerfy.com.br. Alvo: Safari mobile (janela 860x449, dpr 2) e desktop. Sem engine de física externa — módulo próprio de física de moto em JS puro, passo fixo de 1 ms.

MOTO ATUAL (medido):
- Suzuki GSX1300R Hayabusa 3a ger: 188 cv, 149 Nm @7000, corte 11000, lenta 1150, 6 marchas, massa moto 264 kg + piloto 80 kg = 344 kg, entre-eixos 1,48 m, CG a 0,74 m do contato traseiro e 0,60 m de altura, raio de roda 0,3109 m, mu 1,35.
- Empinada: momento real em torno do contato traseiro, integrado. Força que empina = torque do trem no eixo (fMotor = Teng*ratio*EFF/R), não a força do pneu. Limiar calculado = M*g*XR/h = 4.162 N. fMotor em 1a a pico = 4.396 N. Ponto de equilíbrio = atan(XR/h) = 51 graus.
- Existe um "controle de empinada" (barreira mole acima de 24 graus, ganhos K=3000, C=60) que o dono agora RECUSA: ele quer que segurar o ângulo seja trabalho do jogador e que passar do ponto derrube a moto.
- Corpo do piloto é entrada analógica (0,35 s de inércia), desloca o CG 0,058 m e sobe 0,02 m.
- Bug relatado: com a moto PARADA, a frente levanta levemente (provavelmente porque fMotor usa torque do motor mesmo com a embreagem aberta / motor girando solto).

ATORES (medido no código):
- Rivais e trânsito são posicionados RELATIVOS ao jogador (campo relX e lane, x = xMin + 120 + random*260), então repetem o movimento do jogador: ele anda, eles andam; ele para, eles param. Dono quer atores com vida própria (mundo absoluto, velocidade própria, spawn/cull fora da tela).
- Rivais usam o mesmo modelo de código da moto do jogador (cor trocada), ~48 draw calls extras se ficarem detalhados.

PEDIDOS DO DONO (todos, na ordem dele):
1. Tirar toda "ajuda" na empinada: o jogador controla o ângulo; se errar, cai.
2. Corrigir empinada leve com a moto parada.
3. Atores (rivais e trânsito) com vida própria, não espelhando o jogador.
4. Animações dos pilotos: pé no chão com a moto parada; jogar o corpo para dentro na curva; socos, porretes, correntes; moto batendo de leve/médio/forte em carro até derrubar o piloto; física do piloto voando e rolando na pista; piloto correndo até a moto caída, levantando e voltando à corrida.
5. Sistema de impacto completo: moto x trânsito, moto x moto, golpes x rivais.
6. Nitro.
7. Som do motor vindo de simulador de som (engine sim), na versão mais leve possível — peso de download e jogabilidade são critério.

O QUE EU QUERO DE VOCÊ (responda em português, direto, com números e sem enrolação):
A) Tabela de prioridade das 7 frentes: esforço em dias-pessoa, risco técnico, ganho de diversão, e ordem recomendada. Diga explicitamente o que NÃO fazer agora.
B) Arquitetura para atores de mundo absoluto num jogo de arrancada por raias: como spawnar, atualizar, descartar e manter a corrida justa (sem rubber-band escondido), com custo por ator.
C) Animação de piloto sem mocap, num modelo glTF sem rig próprio: o que é mais barato e mais crível — rig procedural por osso (IK de duas mãos/pés), clips curtos em CSS/transform, ou animação por keyframe em código? Ordem de grandeza de linhas e de KB por clip.
D) Física de queda e re-levantar: como fazer o piloto voar/rolar e depois correr até a moto e levantá-la sem virar um sistema de ragdoll completo. Precisa de ragdoll ou dá para um "corpo em 3 estágios" (voando -> rolando -> levantando)?
E) Som de motor: comparar (i) engine_sim WASM existente, (ii) síntese granular com 6 amostras por marcha, (iii) síntese subtrativa por WebAudio (osciladores + filtro + ruído), em KB de download, custo de CPU por quadro e credibilidade. Qual você escolheria para "mais leve possível" e por quê. Diga o tamanho aproximado de cada opção.
F) Road Rash melhorado 2026: o que falta conceitualmente neste jogo que o Road Rash tinha e ninguém lembra (progressão, punição, trânsito hostil, perseguição policial, economia)? Liste 5 coisas, cada uma com esforço.
G) Riscos: onde essa lista vai quebrar o jogo que já funciona. Cite os 3 maiores.
codex
Vou usar os números medidos como base, conferir as referências sobre áudio e Road Rash e marcar as estimativas de implementação e desempenho.
web search: 
web search: Ange Yaghi engine simulator official github real time audio engine simulator webassembly browser ...
web search: 
web search: 'kB'
codex
## A. Prioridade das 7 frentes

**Ordem recomendada: 2 → 1 → 3 → 5 → 4 → 6 → 7.** Corrija primeiro o torque com a embreagem aberta, depois retire a assistência. Faça a primeira colisão funcional antes de produzir as animações de impacto. O áudio fica no fim porque o item 7 pede som de simulador, cuja integração precisa passar pelo orçamento do Safari.

Os valores de esforço e desempenho abaixo são **estimativas de planejamento**, sem benchmark no Safari-alvo. O esforço inclui integração e teste e pressupõe reaproveitar os modelos disponíveis.

| Ordem | Pedido | Frente | Dias-pessoa | Risco técnico | Diversão |
|---:|---:|---|---:|---|---:|
| 1 | 2 | Corrigir torque de empinada com embreagem aberta | 1–2 | Médio | 3/5 |
| 2 | 1 | Remover assistência e ligar a queda por excesso de ângulo | 1–2 | Médio | 5/5 |
| 3 | 3 | Trânsito e rivais em coordenadas absolutas | 3–5 | Médio | 5/5 |
| 4 | 5 | Colisões moto × carro, moto × moto e golpes × rivais | 5–8 | Alto | 5/5 |
| 5 | 4 | Rig, poses, golpes, ejeção, corrida e remontagem | 8–14 | Alto | 5/5 |
| 6 | 6 | Nitro com carga limitada, aplicado no torque do motor | 1–2 | Baixo | 3/5 |
| 7 | 7 | Áudio leve, integração e teste no Safari | 2–5 | Médio a alto | 4/5 |

**Total: 21–38 dias-pessoa.** Na primeira entrega, feche os pedidos 2, 1 e 3, mais uma colisão moto × carro que já acione a queda. **Adie** porretes e correntes, campanha, polícia, ragdoll completo, WASM de simulação completa e rivais detalhados com cerca de 48 draw calls extras por moto.

- **Embreagem:** calcule `fMotor` a partir do torque efetivamente transmitido pelo trem até o eixo. Se o modelo já calcula torque de embreagem, use esse valor no lugar de `Teng` na cadeia de transmissão. Com a embreagem aberta, subir o giro de 1.150 até 11.000 rpm deve deixar essa contribuição em zero. Teste também embreagem parcialmente acoplada na largada para preservar o torque legítimo.
- **Empinada:** remova a barreira de 24° e os ganhos `K=3000`, `C=60`. Os **4.396 N** de pico em 1ª superam os **4.162 N** de limiar em **234 N**, cerca de **5,6%**, nas condições informadas. Use os **51°** como referência do CG nominal. Atualize o ponto de equilíbrio com o CG do piloto, respeitando os **0,35 s** de resposta corporal. Uma regra inicial explícita é disparar a queda ao cruzar esse ponto com rotação para trás. O mesmo estado de queda pode atender colisões depois.

## B. Atores em mundo absoluto

| Etapa | Implementação |
|---|---|
| Estado | Cada ator tem posição longitudinal absoluta `s`, posição lateral, raia-alvo, velocidade, aceleração e ID estável. Só a projeção para render usa `sAtor - sCamera`. |
| Spawn | Pré-gere o tráfego por trecho e semente, com posição, horário e velocidade próprios. Ative os trechos fora do campo visível, dos dois lados se houver visão traseira. Rivais largam do grid no mesmo sinal e mantêm sua identidade até a chegada. |
| Atualização | Mantenha a moto do jogador a **1 ms**. Atualize decisões dos atores a **20–30 Hz**, interpole a pose visual e use a trajetória entre amostras para colisão varrida. Indexe por trecho e raia, incluindo as duas raias durante uma troca. |
| Descarte | Devolva o objeto visual ao pool além da janela de ativação, com histerese. Preserve posição, velocidade e condição dos rivais fora da tela. Atores de tráfego distantes podem avançar em estado simplificado e reaparecer no ponto coerente com o tempo de corrida. |
| Justiça | Mesma semente para a mesma prova e perfil de aceleração, frenagem e velocidade definido por rival antes da largada. A IA pode reagir à distância real para evitar contato. Posição no ranking e distância ao jogador ficam fora do cálculo de desempenho. Na arrancada cronometrada, mantenha as raias de competição livres de tráfego. No modo estrada, valide as situações geradas para evitar bloqueios simultâneos de todas as rotas. |

Dimensione o horizonte pela velocidade relativa máxima do trecho. Por exemplo, **100 m/s × 3 s = 300 m** de antecedência de simulação, além da margem necessária para ativar fora da visão. Com o jogador parado, um carro passando e um rival chegando ao fim são dois testes diretos da independência dos atores.

**Orçamento inicial por ator ativo:** **128–256 B** para estado numérico, sem contar o objeto Three.js ou o modelo, e **5–20 µs por atualização** como meta para movimento e decisão simples. Com **20 atores** e **30 Hz**, isso equivale a **0,05–0,20 ms por quadro a 60 fps**, em média, antes de colisão e render. Para visualizar, mire em **1–3 draw calls por rival simplificado** e **1 por lote instanciado** de carros que compartilhem geometria e material. Quatro rivais de aproximadamente 48 draw calls já somariam **~192 chamadas extras**.

## C. Piloto sem mocap

**Escolha um rig 3D simples com keyframes curtos e IK de dois segmentos nos contatos.** Se o glTF tem uma malha contínua, faça skinning e pesos uma vez. Se já vem em peças separadas, uma hierarquia de pivôs é mais barata para prototipar. Use IK para mãos nas manoplas, pé na pedaleira e pé no chão. Controle tronco e quadril proceduralmente para inclinar na curva. Use clips para soco, porrete, corrente, corrida e levantar a moto. Durante um golpe, libere a mão que bate e preserve a outra na manopla.

| Opção | Ordem de grandeza | Aplicação |
|---|---|---|
| Rig procedural + IK | **200–400 linhas** compartilhadas, **0 KB por clip** para poses puramente procedurais | Melhor para pé no chão, inclinação e contatos que mudam com a moto e a pista. |
| CSS / transform | **20–60 linhas**, **0,3–2 KB** por sequência comprimida | CSS serve à interface. Pivôs com `Object3D` servem a peças rígidas do piloto 3D, com deformação limitada nas juntas. |
| Keyframes 3D | **30–120 linhas** de dados por ação se escritos em JS, ou **1–8 KB comprimidos por clip** exportado de **0,3–2 s** | Melhor para ações com antecipação, contato e recuperação. Use `AnimationMixer` para misturar com a pose de pilotagem. |

Os tamanhos por clip são incrementais e excluem malha, texturas, rig e código compartilhado.

## D. Queda e recuperação

**Dá para fazer em três estágios**, com uma cápsula para o piloto, uma trajetória separada para a moto e uma máquina de estados:

1. **Voando.** A cápsula herda a velocidade do piloto na moto e recebe o impulso do contato. Integre gravidade, rotação e colisão varrida com o piso. Uma pose de ejeção dá movimento aos membros.
2. **Rolando.** No primeiro contato, converta parte da velocidade tangencial em rotação visual e dissipe energia com atrito. Misture duas ou três poses de rolamento conforme a rotação. A moto desliza separadamente até parar. As cápsulas e os volumes da moto continuam em coordenadas absolutas.
3. **Recuperando.** Ao estabilizar, toque a pose de levantar do chão. Corra até um ponto ao lado da moto, atravesse raias considerando o tráfego, alinhe as mãos à moto por IK e toque o clip de erguer. Reative a pilotagem na remontagem, com o cronômetro e os rivais seguindo durante toda a sequência.

Para os impactos, use **velocidade relativa na normal do contato, impulso e ponto de aplicação**. Leve gera reação visual e perturbação. Médio gera perda de estabilidade recuperável. Forte ejeta. Use o mesmo resolvedor para contatos, com regras de consequência por tipo. Golpes têm janela ativa, volume varrido e **um acerto por alvo por execução**. Calibre as três faixas em colisões frontais, laterais e de raspão antes de fixar limiares.

## E. Som do motor

Estimativas de **download comprimido** e de **tempo de CPU de áudio acumulado em 16,7 ms**, para **um motor ativo**. O processamento de áudio roda fora da renderização quando implementado no grafo Web Audio ou em `AudioWorklet`. As faixas são orçamentos para protótipo, sem medição dos binários ou do iPhone. [Especificação Web Audio](https://www.w3.org/TR/webaudio/)

| Opção | Download | CPU por intervalo de quadro a 60 fps | Credibilidade |
|---|---:|---:|---|
| **Engine Sim WASM** | **~500–3.000 KB** para um port com simulação mais completa. **~50–300 KB** como meta para um núcleo de áudio enxuto | **~0,5–4 ms** completo, **~0,2–1,5 ms** enxuto | Alta com parametrização certa. Há um port de navegador da simulação e outro que extrai só o algoritmo de áudio. [Open Engine Simulator](https://github.com/zabayone/open-engine-sim) · [engine-sound](https://github.com/pbonnard/engine-sound) |
| **Granular, 6 amostras × 6 marchas** | **~300–650 KB** para 36 amostras mono de 2–3 s a 32–48 kb/s | **~0,1–0,6 ms** | Alta com boa fonte e transições bem feitas. O banco por marcha paga download repetido. Um banco compartilhado por RPM e carga pode vir do simulador offline. |
| **Subtrativa Web Audio** | **~3–12 KB** de JS comprimido, com ruído gerado localmente | **~0,03–0,25 ms** | Média. Responde rápido ao acelerador, mas exige ajuste fino para soar como um quatro cilindros. |

**Menor download absoluto:** subtrativa, com pulsos, filtro dependente da carga e ruído de admissão. Para o quatro cilindros de quatro tempos, comece em `RPM / 30`, cerca de **38 Hz na lenta** e **367 Hz no corte**, com harmônicos e transientes de troca. **Para cumprir o pedido de som vindo de simulador:** eu renderizaria **6 loops totais** offline no Engine Sim e faria crossfade por RPM, com carga modulando ganho e filtro. A **2–3 s por loop e 32–48 kb/s**, o áudio fica em **~48–108 KB**. Se a simulação ao vivo for obrigatória, teste primeiro o port enxuto. No Safari, inicie o áudio no toque de largada e meça falhas durante colisões e pelotões.

## F. Cinco ideias de Road Rash para recuperar

Os esforços abaixo são adicionais à tabela A e pressupõem que atores e colisões já funcionam. O manual de *Road Rash II* documenta qualificação, condição da moto, multas, reparos, loja e a volta à moto em meio ao trânsito. [Manual de Road Rash II](https://manuals.sega.com/genesismini/pdf/ROAD_RASH_II.pdf)

| Ideia | Aplicação | Dias-pessoa |
|---|---|---:|
| **Qualificação por circuito** | Exigir colocações mínimas em várias pistas para subir de categoria. Salvar quais provas já foram classificadas. | 2–4 |
| **Punição que afeta a próxima prova** | Dano persistente, abandono se a moto quebrar e custo de reparo. Deixar o desgaste visível antes da largada. | 2–4 |
| **Trânsito como adversário** | Carros cruzando ou fechando espaço com sinais legíveis. Na volta à moto, permitir ao jogador desviar e parar para esperar uma brecha. | 3–5 |
| **Polícia como ator da prova** | Policial com posição e desempenho próprios, perseguição anunciada, chance de captura durante a recuperação e multa após a corrida. | 4–7 |
| **Economia com escolhas de pilotagem** | Prêmio por resultado e motos com compromissos de massa, tração e potência. Estimativa para **2–3 configurações** reaproveitando arte. | 4–7 |

## G. Os 3 maiores riscos

1. **Estragar a largada ao corrigir a empinada.** Com só **234 N** de diferença nominal entre o pico de 1ª e o limiar, mudanças no torque transmitido têm efeito grande. Compare os traços de embreagem aberta, lançamento com patinação e aceleração plena em 1ª. Confira torque, ângulo, velocidade angular e tempo de arrancada.
2. **Criar impactos duplicados ou perdas de controle entre atualizações.** O passo de **1 ms** do jogador convive com atores a **20–30 Hz**. Use trajetória varrida, ordene contatos pelo instante de impacto e dê a uma única máquina de estados autoridade sobre ejeção e remontagem. Teste raspões, troca de raia, batidas consecutivas e retomada após pausa.
3. **Estourar o quadro no Safari com pelotão, rig e áudio simultâneos.** O alvo informado equivale a um buffer de **1.720 × 898**, cerca de **1,54 milhão de pixels** se renderizado no DPR 2. Para **60 fps**, meça o **p95 contra 16,7 ms**, além de draw calls e falhas de áudio, com tráfego, rivais e uma queda na mesma cena. Essa medição decide quantos rivais detalhados e rigs ativos cabem.
tokens used
19,587
## A. Prioridade das 7 frentes

**Ordem recomendada: 2 → 1 → 3 → 5 → 4 → 6 → 7.** Corrija primeiro o torque com a embreagem aberta, depois retire a assistência. Faça a primeira colisão funcional antes de produzir as animações de impacto. O áudio fica no fim porque o item 7 pede som de simulador, cuja integração precisa passar pelo orçamento do Safari.

Os valores de esforço e desempenho abaixo são **estimativas de planejamento**, sem benchmark no Safari-alvo. O esforço inclui integração e teste e pressupõe reaproveitar os modelos disponíveis.

| Ordem | Pedido | Frente | Dias-pessoa | Risco técnico | Diversão |
|---:|---:|---|---:|---|---:|
| 1 | 2 | Corrigir torque de empinada com embreagem aberta | 1–2 | Médio | 3/5 |
| 2 | 1 | Remover assistência e ligar a queda por excesso de ângulo | 1–2 | Médio | 5/5 |
| 3 | 3 | Trânsito e rivais em coordenadas absolutas | 3–5 | Médio | 5/5 |
| 4 | 5 | Colisões moto × carro, moto × moto e golpes × rivais | 5–8 | Alto | 5/5 |
| 5 | 4 | Rig, poses, golpes, ejeção, corrida e remontagem | 8–14 | Alto | 5/5 |
| 6 | 6 | Nitro com carga limitada, aplicado no torque do motor | 1–2 | Baixo | 3/5 |
| 7 | 7 | Áudio leve, integração e teste no Safari | 2–5 | Médio a alto | 4/5 |

**Total: 21–38 dias-pessoa.** Na primeira entrega, feche os pedidos 2, 1 e 3, mais uma colisão moto × carro que já acione a queda. **Adie** porretes e correntes, campanha, polícia, ragdoll completo, WASM de simulação completa e rivais detalhados com cerca de 48 draw calls extras por moto.

- **Embreagem:** calcule `fMotor` a partir do torque efetivamente transmitido pelo trem até o eixo. Se o modelo já calcula torque de embreagem, use esse valor no lugar de `Teng` na cadeia de transmissão. Com a embreagem aberta, subir o giro de 1.150 até 11.000 rpm deve deixar essa contribuição em zero. Teste também embreagem parcialmente acoplada na largada para preservar o torque legítimo.
- **Empinada:** remova a barreira de 24° e os ganhos `K=3000`, `C=60`. Os **4.396 N** de pico em 1ª superam os **4.162 N** de limiar em **234 N**, cerca de **5,6%**, nas condições informadas. Use os **51°** como referência do CG nominal. Atualize o ponto de equilíbrio com o CG do piloto, respeitando os **0,35 s** de resposta corporal. Uma regra inicial explícita é disparar a queda ao cruzar esse ponto com rotação para trás. O mesmo estado de queda pode atender colisões depois.

## B. Atores em mundo absoluto

| Etapa | Implementação |
|---|---|
| Estado | Cada ator tem posição longitudinal absoluta `s`, posição lateral, raia-alvo, velocidade, aceleração e ID estável. Só a projeção para render usa `sAtor - sCamera`. |
| Spawn | Pré-gere o tráfego por trecho e semente, com posição, horário e velocidade próprios. Ative os trechos fora do campo visível, dos dois lados se houver visão traseira. Rivais largam do grid no mesmo sinal e mantêm sua identidade até a chegada. |
| Atualização | Mantenha a moto do jogador a **1 ms**. Atualize decisões dos atores a **20–30 Hz**, interpole a pose visual e use a trajetória entre amostras para colisão varrida. Indexe por trecho e raia, incluindo as duas raias durante uma troca. |
| Descarte | Devolva o objeto visual ao pool além da janela de ativação, com histerese. Preserve posição, velocidade e condição dos rivais fora da tela. Atores de tráfego distantes podem avançar em estado simplificado e reaparecer no ponto coerente com o tempo de corrida. |
| Justiça | Mesma semente para a mesma prova e perfil de aceleração, frenagem e velocidade definido por rival antes da largada. A IA pode reagir à distância real para evitar contato. Posição no ranking e distância ao jogador ficam fora do cálculo de desempenho. Na arrancada cronometrada, mantenha as raias de competição livres de tráfego. No modo estrada, valide as situações geradas para evitar bloqueios simultâneos de todas as rotas. |

Dimensione o horizonte pela velocidade relativa máxima do trecho. Por exemplo, **100 m/s × 3 s = 300 m** de antecedência de simulação, além da margem necessária para ativar fora da visão. Com o jogador parado, um carro passando e um rival chegando ao fim são dois testes diretos da independência dos atores.

**Orçamento inicial por ator ativo:** **128–256 B** para estado numérico, sem contar o objeto Three.js ou o modelo, e **5–20 µs por atualização** como meta para movimento e decisão simples. Com **20 atores** e **30 Hz**, isso equivale a **0,05–0,20 ms por quadro a 60 fps**, em média, antes de colisão e render. Para visualizar, mire em **1–3 draw calls por rival simplificado** e **1 por lote instanciado** de carros que compartilhem geometria e material. Quatro rivais de aproximadamente 48 draw calls já somariam **~192 chamadas extras**.

## C. Piloto sem mocap

**Escolha um rig 3D simples com keyframes curtos e IK de dois segmentos nos contatos.** Se o glTF tem uma malha contínua, faça skinning e pesos uma vez. Se já vem em peças separadas, uma hierarquia de pivôs é mais barata para prototipar. Use IK para mãos nas manoplas, pé na pedaleira e pé no chão. Controle tronco e quadril proceduralmente para inclinar na curva. Use clips para soco, porrete, corrente, corrida e levantar a moto. Durante um golpe, libere a mão que bate e preserve a outra na manopla.

| Opção | Ordem de grandeza | Aplicação |
|---|---|---|
| Rig procedural + IK | **200–400 linhas** compartilhadas, **0 KB por clip** para poses puramente procedurais | Melhor para pé no chão, inclinação e contatos que mudam com a moto e a pista. |
| CSS / transform | **20–60 linhas**, **0,3–2 KB** por sequência comprimida | CSS serve à interface. Pivôs com `Object3D` servem a peças rígidas do piloto 3D, com deformação limitada nas juntas. |
| Keyframes 3D | **30–120 linhas** de dados por ação se escritos em JS, ou **1–8 KB comprimidos por clip** exportado de **0,3–2 s** | Melhor para ações com antecipação, contato e recuperação. Use `AnimationMixer` para misturar com a pose de pilotagem. |

Os tamanhos por clip são incrementais e excluem malha, texturas, rig e código compartilhado.

## D. Queda e recuperação

**Dá para fazer em três estágios**, com uma cápsula para o piloto, uma trajetória separada para a moto e uma máquina de estados:

1. **Voando.** A cápsula herda a velocidade do piloto na moto e recebe o impulso do contato. Integre gravidade, rotação e colisão varrida com o piso. Uma pose de ejeção dá movimento aos membros.
2. **Rolando.** No primeiro contato, converta parte da velocidade tangencial em rotação visual e dissipe energia com atrito. Misture duas ou três poses de rolamento conforme a rotação. A moto desliza separadamente até parar. As cápsulas e os volumes da moto continuam em coordenadas absolutas.
3. **Recuperando.** Ao estabilizar, toque a pose de levantar do chão. Corra até um ponto ao lado da moto, atravesse raias considerando o tráfego, alinhe as mãos à moto por IK e toque o clip de erguer. Reative a pilotagem na remontagem, com o cronômetro e os rivais seguindo durante toda a sequência.

Para os impactos, use **velocidade relativa na normal do contato, impulso e ponto de aplicação**. Leve gera reação visual e perturbação. Médio gera perda de estabilidade recuperável. Forte ejeta. Use o mesmo resolvedor para contatos, com regras de consequência por tipo. Golpes têm janela ativa, volume varrido e **um acerto por alvo por execução**. Calibre as três faixas em colisões frontais, laterais e de raspão antes de fixar limiares.

## E. Som do motor

Estimativas de **download comprimido** e de **tempo de CPU de áudio acumulado em 16,7 ms**, para **um motor ativo**. O processamento de áudio roda fora da renderização quando implementado no grafo Web Audio ou em `AudioWorklet`. As faixas são orçamentos para protótipo, sem medição dos binários ou do iPhone. [Especificação Web Audio](https://www.w3.org/TR/webaudio/)

| Opção | Download | CPU por intervalo de quadro a 60 fps | Credibilidade |
|---|---:|---:|---|
| **Engine Sim WASM** | **~500–3.000 KB** para um port com simulação mais completa. **~50–300 KB** como meta para um núcleo de áudio enxuto | **~0,5–4 ms** completo, **~0,2–1,5 ms** enxuto | Alta com parametrização certa. Há um port de navegador da simulação e outro que extrai só o algoritmo de áudio. [Open Engine Simulator](https://github.com/zabayone/open-engine-sim) · [engine-sound](https://github.com/pbonnard/engine-sound) |
| **Granular, 6 amostras × 6 marchas** | **~300–650 KB** para 36 amostras mono de 2–3 s a 32–48 kb/s | **~0,1–0,6 ms** | Alta com boa fonte e transições bem feitas. O banco por marcha paga download repetido. Um banco compartilhado por RPM e carga pode vir do simulador offline. |
| **Subtrativa Web Audio** | **~3–12 KB** de JS comprimido, com ruído gerado localmente | **~0,03–0,25 ms** | Média. Responde rápido ao acelerador, mas exige ajuste fino para soar como um quatro cilindros. |

**Menor download absoluto:** subtrativa, com pulsos, filtro dependente da carga e ruído de admissão. Para o quatro cilindros de quatro tempos, comece em `RPM / 30`, cerca de **38 Hz na lenta** e **367 Hz no corte**, com harmônicos e transientes de troca. **Para cumprir o pedido de som vindo de simulador:** eu renderizaria **6 loops totais** offline no Engine Sim e faria crossfade por RPM, com carga modulando ganho e filtro. A **2–3 s por loop e 32–48 kb/s**, o áudio fica em **~48–108 KB**. Se a simulação ao vivo for obrigatória, teste primeiro o port enxuto. No Safari, inicie o áudio no toque de largada e meça falhas durante colisões e pelotões.

## F. Cinco ideias de Road Rash para recuperar

Os esforços abaixo são adicionais à tabela A e pressupõem que atores e colisões já funcionam. O manual de *Road Rash II* documenta qualificação, condição da moto, multas, reparos, loja e a volta à moto em meio ao trânsito. [Manual de Road Rash II](https://manuals.sega.com/genesismini/pdf/ROAD_RASH_II.pdf)

| Ideia | Aplicação | Dias-pessoa |
|---|---|---:|
| **Qualificação por circuito** | Exigir colocações mínimas em várias pistas para subir de categoria. Salvar quais provas já foram classificadas. | 2–4 |
| **Punição que afeta a próxima prova** | Dano persistente, abandono se a moto quebrar e custo de reparo. Deixar o desgaste visível antes da largada. | 2–4 |
| **Trânsito como adversário** | Carros cruzando ou fechando espaço com sinais legíveis. Na volta à moto, permitir ao jogador desviar e parar para esperar uma brecha. | 3–5 |
| **Polícia como ator da prova** | Policial com posição e desempenho próprios, perseguição anunciada, chance de captura durante a recuperação e multa após a corrida. | 4–7 |
| **Economia com escolhas de pilotagem** | Prêmio por resultado e motos com compromissos de massa, tração e potência. Estimativa para **2–3 configurações** reaproveitando arte. | 4–7 |

## G. Os 3 maiores riscos

1. **Estragar a largada ao corrigir a empinada.** Com só **234 N** de diferença nominal entre o pico de 1ª e o limiar, mudanças no torque transmitido têm efeito grande. Compare os traços de embreagem aberta, lançamento com patinação e aceleração plena em 1ª. Confira torque, ângulo, velocidade angular e tempo de arrancada.
2. **Criar impactos duplicados ou perdas de controle entre atualizações.** O passo de **1 ms** do jogador convive com atores a **20–30 Hz**. Use trajetória varrida, ordene contatos pelo instante de impacto e dê a uma única máquina de estados autoridade sobre ejeção e remontagem. Teste raspões, troca de raia, batidas consecutivas e retomada após pausa.
3. **Estourar o quadro no Safari com pelotão, rig e áudio simultâneos.** O alvo informado equivale a um buffer de **1.720 × 898**, cerca de **1,54 milhão de pixels** se renderizado no DPR 2. Para **60 fps**, meça o **p95 contra 16,7 ms**, além de draw calls e falhas de áudio, com tráfego, rivais e uma queda na mesma cena. Essa medição decide quantos rivais detalhados e rigs ativos cabem.
