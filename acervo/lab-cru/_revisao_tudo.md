Você é revisor sênior de JavaScript, Web Audio API e simulação física. Sua tarefa é AUDITAR o laboratório de física de arrancada que roda em produção, procurando defeitos REAIS. Não elogie, não resuma o que o código faz. Só defeitos.

ARQUIVOS (leia todos, no disco):
/var/www/bancada/_lab-inercia/index.html
/var/www/bancada/_lab-inercia/lab-inercia.js
/var/www/bancada/_lab-inercia/hud-lab.js
/var/www/bancada/_lab-inercia/hud-oficial.css
/var/www/bancada/_lab-inercia/worklet-lab.js
/var/www/bancada/_lab-inercia/motor_main2.js
/var/www/bancada/_lab-inercia/motor_worker2.js
/var/www/bancada/_lab-inercia/som-lab.js

CONTEXTO DE PRODUÇÃO (fatos medidos, não suposições):
- O motor físico é NOSSO (lab-inercia.js, passo de 2 ms). O engine_sim (WASM, motor Ferrari F136 V8 em .mr) é usado SOMENTE como gerador de som: recebe es_set_dyno(1, rpm) e es_set_throttle, e devolve PCM a 44,1 kHz. Ele NUNCA é solto — soltar matava o motor (medido 193 -> 0 rpm).
- O PCM sai do Worker (motor_worker2.js) em blocos de 512 amostras, em lotes de 4, e é tocado num AudioWorklet (worklet-lab.js) que reamostra 44100 -> 48000 com emenda interpolada.
- Aparelho do dono: MacIntel 8 núcleos, AudioContext 48 kHz, baseLatency 2,7 ms + outputLatency 9,1 ms.
- No JSON de telemetria mais recente dele: bloco 512 (11,61 ms de áudio), msBlock 21,88 ms, underruns 1423, nCortes 10, simFreq 1200, level 0,0020. Ou seja: o gerador gasta 1,88x o tempo que tem.
- Regra dura do dono: NADA de plano B, nada sintético. Se o engine_sim não subir, o motivo aparece na tela e não toca nada.

O QUE PROCURAR, em ordem de gravidade:
1. Qualquer caminho em que o som fique mudo, picotado ou com o gerador sobrecarregado sem que a tela diga a verdade.
2. Números que MENTEM: rótulo que não corresponde à medida (ex: latência calculada com a fila vazia no instante da leitura), unidade errada, arredondamento que esconde erro.
3. Física: estado que pode virar NaN/Infinity, divisão por zero, integração instável, dependência da taxa de quadros (física que muda com o fps), passo de 2 ms que na verdade varia.
4. Condições de corrida: boot x clique, troca de carro, aba em segundo plano, retorno do background, dois workers vivos.
5. Web Audio: AudioParam recebendo NaN, nó desconectado, grafo sem ciclo de vida, gravação que muda o roteamento, autoplay bloqueado.
6. Auditoria de UI: botão/tecla que não faz nada, painel cortado em 678x322, campo que grava valor inválido.
7. Código morto ou comentário que afirma algo falso sobre o código atual.

FORMATO DA RESPOSTA (obrigatório, nesta ordem):
Para cada defeito:
[P0|P1|P2|P5] arquivo:linha — defeito em uma frase
  COMO SE MANIFESTA: efeito observável para o jogador/dono
  COMO PROVAR: medição ou teste concreto que confirma/desmente
  CORREÇÃO: patch mínimo, com o código exato

Ordene do mais grave para o menos. Se um item depender de medição que você não pode fazer, diga "medir: <o que>". Termine com uma seção "NÃO É DEFEITO" listando o que você verificou e está correto (para eu não gastar tempo).
