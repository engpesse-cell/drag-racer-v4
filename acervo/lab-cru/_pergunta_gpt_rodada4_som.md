REGRA DURA DO DONO (17/11/2026), vale para o jogo inteiro, sem exceção:
"NADA de plano B, nada sintético, isso é regra pro jogo todo."
Eu tinha posto um sintetizador de emergência quando o engine_sim não subia. Removi por
completo: se o motor não sobe, o som NÃO toca e o motivo fica escrito na tela. Silêncio
honesto, nunca som falso. Registre isso como restrição de projeto em tudo que você me
propuser daqui pra frente (áudio, arte, física, dados): nada de preencher lacuna com
aproximação que se passa por real.

Segundo ponto dele: "o som saiu mas com som de brinquedinho, não som de motor V8 de verdade
da Ferrari".
DIAGNÓSTICO MEDIDO (gravei a saída de áudio do próprio lab e analisei a FFT, 3 arquivos):
- O /worklet.js do jogo declara uma tabela de modos (fone/notebook/celular) com drive,
  present, harm, grit — e o laço process() NUNCA usa nada disso. Ele só reamostra e limita.
- PCM do engine_sim cru, em qualquer modo: centróide espectral 136 Hz em marcha lenta,
  energia 1k-3k = 0,1% e 3k-8k = 0,0%. Ou seja: um zumbido em ~130 Hz, sem harmônicos.
- Depois de eu implementar a cadeia de timbre (saturação tanh, oitava retificada, grão de
  escape em ruído passado em HP 1,2 kHz, ressonância de presença em 2,3 kHz):
  marcha lenta centróide 654 Hz, harmônicos da ordem de fogo (F0 = rpm/60*4) passaram de
  1,8% para 85,2% da energia; em carga 476 Hz e 51,9%; 3k-8k = 1,7%.

PERGUNTAS:
1) Para um V8 aspirado de 4,5 L a 900-9.000 rpm, essa distribuição é plausível? Qual seria a
   assinatura espectral de referência (por banda de oitava e por ordem de fogo) para eu
   comparar em vez de julgar de ouvido?
2) O que mais falta para soar V8 de Ferrari e não "brinquedo", SEM sample gravado: ordem de
   fogo versus ordem de meia-ordem, ressonâncias de coletor/escape (Helmholtz), batimento
   entre bancos, ruído de corte de ignição no limitador, camada de admissão, efeito Doppler
   por rpm, saturação assimétrica? Diga o que é indispensável e o que é enfeite.
3) Saturação tanh gera harmônicos mas também "alisia" o transiente. Existe risco de eu estar
   mascarando um erro do engine_sim com DSP? Como separar "o motor está errado" de "o timbre
   está errado"?
4) Meu modo 'notebook' corta 190 Hz e devolve o grave por harmônicos (lowKeep 0,25). Em caixa
   de notebook isso é o certo, ou eu deveria usar um shelf em vez de corte seco? Números.
5) Restrição adicional da regra dura: sem sample. Então qualquer melhoria tem de ser síntese
   ou processamento do PCM do engine_sim. Lista do que é possível por essa via, ranqueada por
   impacto.
