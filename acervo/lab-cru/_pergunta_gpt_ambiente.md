Sou engenheiro de um simulador de arrancada web. O motorista (dono do projeto) determinou uma regra de arquitetura:

O ambiente PADRÃO de tudo é RUA: carro com pneu no chão, motor, câmbio, embreagem, volante/peso, piso (seco/molhado/terra). O DINAMÔMETRO é um ambiente COMPLEMENTAR e opcional (o jogador paga créditos para testar ali o ajuste/potência que ganhou em upgrade antes de ir para a pista). O dinamômetro NÃO pode mandar em nada do ambiente padrão.

Situação atual do código: usamos o engine_sim (engine-sim do AngeTheGreat, compilado para WASM) com `es_set_dyno(1, rpm)` — o dinamômetro interno do simulador segura o virabrequim no giro que a nossa física calculou. Foi assim que o laboratório funcionou até agora. Medimos hoje:

1) Com `es_set_dyno(1, rpm)` (dyno duro segurando o giro): o som sai, a combustão acontece, o motor acompanha degraus de giro em 23 ms. Porém a marcha lenta fica cravada em 900,0 rpm, sem oscilação, e o dono percebe como "forjado/artificial".
2) Com o dyno DESLIGADO (`es_set_dyno(0,0)`) + `es_starter(1)` por 40 blocos + acelerador 0,06: o motor sobe até ~200 rpm durante a partida e MORRE (rpm vai a 0) em todas as cargas de freio testadas (30, 60 e 90 N·m). Ou seja: neste build, sem alguém segurando o giro, a combustão não se sustenta sozinha.
3) Existe `es_dyno_soft(fator)` e `es_set_brake(N·m)` e `es_set_clutch(0..1)` disponíveis, além de leitura de `es_rpm`, `es_torque_nm`, `es_map_pa`, `es_afr_mass`, `es_ve`.

Perguntas objetivas, por favor responda em ordem:

A) Do ponto de vista de arquitetura de simulação, qual é o desenho correto para que o AMBIENTE PADRÃO seja rua com o motor como fonte de verdade (torque do motor entra na transmissão; rpm do motor vem do próprio motor), e o dinamômetro exista apenas como ambiente isolado opcional?

B) Como sustentar a marcha lenta sem o dyno duro? Avalie as opções: (i) `es_dyno_soft` como acoplamento macio (o quanto isso ainda "manda" no giro?), (ii) carga de freio representando a transmissão, (iii) controlador de marcha lenta (PID) no nosso lado mandando acelerador, (iv) partir para modelar o motor fora do engine_sim. Diga qual você escolheria e por quê, com o critério de julgamento explícito.

C) Que variáveis o ambiente rua precisa ter explicitamente (lista): volante/inércia rotacional, embreagem, câmbio, diferencial, pneu (modelo), piso (mu e resistência ao rolamento), massa e distribuição, arrasto/aerodinâmica, temperatura, etc. Para cada uma, diga se ela deve ser variável do jogador, do cenário, ou constante física.

D) O que a bancada (dinamômetro) deve fazer diferente da rua para ser um ambiente separado e honesto, e como isolar as duas coisas no código sem duplicar o motor?

E) Riscos e erros típicos nesse tipo de arquitetura (o que costuma dar errado quando se tenta fazer o motor ser a fonte de verdade em simulador web de navegador).

Contexto extra: é um jogo web (Three.js + WebAudio + WASM), roda em navegador (MacBook e celular), e a meta de produto é um simulador de arrancada com carro real, marcas reais, que rode em iPhone e Android topo de linha.
