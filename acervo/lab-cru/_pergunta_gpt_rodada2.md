Segunda rodada sobre o MESMO laboratório. A primeira rodada mudou o desenho: adotei curva de
torque rpm->N·m como fonte da física (engine_sim só som/giro), ω da roda como estado separado,
embreagem com capacidade, câmera ortográfica e freio no B. O lab está no ar e MEDIDO:

https://bancada.listerfy.com.br/_lab-inercia/

RESULTADO MEDIDO (Playwright, passo fixo de 2 ms, mesma entrada duas vezes = idêntico ao 9º
decimal):
- Ferrari 458, 1.485 kg, µ 1,25, controle de tração ligado, pneu com pico em 10% de slip:
  0-100 km/h 4,36 s · 0-200 km/h 10,39 s (9,77 com nitro, gasta 1,07 kg) ·
  400 m 11,80 s a 215 km/h · freio 120->0 em 51,8 m / 3,17 s ·
  burnout: carro 0 km/h, motor 9.003 rpm, escorregamento 100%, pneu 246 °C ·
  sem controle de tração: slip 1 desde o início (borrachão).
- Ficha da 458: 0-100 3,4 s · 0-200 10,4 s · 400 m 11,5 s a 202 km/h.
- Regulador de escorregamento do controle de tração: ganho = clamp(1.06 - 5*(slip-0.11), 0.10, 1.06)
  aplicado sobre o torque de aderência (µ·Fz do eixo traseiro / relação / eficiência).
- Freio: capacidade 1,30 g repartida 68/32, cada eixo limitado por µ·Fz do próprio eixo.
- Embreagem: rigidez 200 N·m por rad/s, capacidade 520 N·m, trava com |slip| < 4 rad/s.
- Motor: curva [900:300, 1500:380, 2500:400, 3250:432, 4500:497, 6000:540, 7000:524, 8000:486,
  9000:443] N·m; atrito -(12 + 7·rpm/1000)·(1 - min(1, pedal·1,3)); governador de lenta só
  abaixo de 1,12·idle.
- Consumo: potência no eixo x 300 g/kWh / 0,745 kg/L. Tanque 78 L.
- Câmbio: troca decidida pela velocidade do carro (rpmNaMarcha) e, com embreagem travada, pelo
  maior entre ela e o giro do motor; 0,12 s de tempo morto.

PERGUNTAS, uma por uma:
1) Dos números acima, qual é o mais suspeito de estar "certo por coincidência"? Onde você
   apertaria a verificação primeiro? O 0-100 em 4,36 s contra 3,4 s de ficha: é só diferença
   de largada (controle de escorregamento/µ de pista preparada) ou tem erro de modelagem meu?
2) O que ainda falta para o lab ser uma bancada de física confiável que eu possa usar para
   calibrar o JOGO (que roda a mesma física)? Liste o que eu deveria medir antes de confiar.
3) Que teste automatizado você escreveria que pegaria o erro que os meus não pegam? Meus testes
   são: repouso, largada, 0-100, 0-200, 400 m, frenagem, burnout, determinismo, e a UI por
   teclado (espaço/B/E/N) mais o som (blocos do worklet, AudioContext running, rpm seguindo).
4) O regulador de escorregamento do controle de tração é física de verdade (TC cortando
   torque) ou é gambiarra que vai esconder erro de pneu? Se for gambiarra, qual é a forma
   correta de modelar tração limitada sem inventar controle?
5) O que eu NÃO estou vendo: qual grandeza dessa lista está sendo calculada no lugar errado
   (ex.: transferência de carga usando a aceleração do passo anterior, temperatura do pneu
   realimentando o µ, força do freio limitada por µ·Fz com µ já reduzido por temperatura)?
