Você é diretor de jogo de corrida. Preciso de um parecer TÉCNICO e CURTO (máx. 900 palavras, em português) sobre o que o modo MOTO do nosso jogo precisa ter.

O QUE JÁ EXISTE (tudo medido, não é plano):
- Jogo web (three.js + WebGL) de arrancada: modo CARRO. O carro fica travado na reta da pista; quando muito, "acompanha" a curva automaticamente. Não existe volante livre.
- Pista 3D oficial: Rota 66, reconstruída com dados de LiDAR (relevo e traçado reais). Pista em /pista.js, curvas medidas em curvas.json (214 curvas com raio e ângulo).
- 22 carros com malha GLB real + ficha técnica por carro (massa, entre-eixos, distribuição de peso, área frontal, câmbio, relações, curva de torque).
- Motor: engine_sim (AngeTheGreat) em WebAssembly, rodando em Web Worker. Cada motor é um script .mr que CALCULA a combustão (não é WAV). 20 motores no catálogo (Hayabusa I4, EJ25, 2JZ, LS, Ferrari V8, Harley shovelhead, Kohler CH750 de kart etc.). Renderiza 1024 amostras por bloco, 8,75 ms por bloco.
- Câmbio manual com embreagem (pedal, ponto de patinação, stall, câmbio de marchas), HUD com conta-giros, velocímetro, marcha, tempo e distância de arrancada (402 m).
- Laboratório de inércia e laboratório de motor já estudados: massa total, transferência de peso na arrancada, carga em cada suspensão (dianteira/traseira), squat, empinada da moto, e a relação entre torque, relação de marcha, raio de roda e aceleração.
- Modo MOTO existe hoje como protótipo ruim: a moto anda em linha reta, presa a faixas (lanes). Tem inclinação (lean) calculada, empinada (wheelie), mas SEM direção livre, SEM colisão, SEM física de suspensão.

O QUE O DONO QUER (palavras dele): "pegar o que já temos avançado no modo carro e adicionar nesse modo, trocando o carro por uma moto e dando liberdade pra ir pra direita ou pra esquerda, diferente do modo carro que fica na reta travado. Adicionar colisão real também, física real."

PERGUNTAS (responda em itens curtos, com número quando fizer sentido):
1. Qual é o modelo físico mínimo e correto de uma MOTO em curva a alta velocidade? (contra-esterço, lean, raio de curva em função de v e do ângulo de lean, limite de atrito, o que quebra primeiro). Dê as equações com símbolos.
2. Como tratar colisão sem motor de física pesado: o que colidir, com que forma (cápsula? raio?), o que acontece ao bater (queda, deslizamento, perda de velocidade), e como evitar tunneling a 300 km/h com passo de 16 ms.
3. Transferência de peso e suspensão: como usar massa, entre-eixos (1.480 mm), altura do CG e carga dianteira/traseira para que a moto empine, mergulhe no freio e perca aderência de forma crível. Quais números por eixo.
4. Direção livre: qual o mapeamento de input correto para mouse/teclado/gamepad numa moto (não é o mesmo do carro). Deadzone, sensibilidade, retorno ao centro, contra-esterço.
5. O que esse modo precisa ter para ser DIVERTIDO e não um passeio (progressão, risco, recompensa, rival, obstáculo). Ordene por impacto com esforço.
6. Liste os 5 erros que fazem um jogo de moto parecer falso, e como evitá-los.

Sem introdução e sem repetir a pergunta. Só o parecer.
