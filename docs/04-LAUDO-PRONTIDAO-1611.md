# LAUDO — PRONTIDÃO DA LARGADA (16/11/2026)

Escopo: **física de prontidão** — diferencial pela aderência e largada coerente.
**Meta de ET continua fora de escopo** (decisão turbo×15-16 s é do dono). O ET que aparece
aqui é consequência medida, não foi perseguido: nenhum ajuste foi escolhido por ET.

## Bancada (é o juiz)

- `node bancada/prontidao.js` — largada com a entrada do jogo (2,4 s de árvore com pedal 0,9 e
  embreagem aberta, depois verde). Mede 60 ft, 1/8 mi, ET, uso do pneu, patinação e bog.
- `node bancada/prontidao.js --parado` — larga da lenta (sem gripar): prova que não trava em impasse.
- `node bancada/prontidao_varre.js` — variantes 1-a-1 (antes / diff / diff+lar / …).
- `node bancada/prova_jogo.js` — roda o **caminho do jogo**: extrai `aplicaCaixa()` do próprio
  `jogo.js` e aplica a caixa de `carros.json`. Prova que a relação total da 1ª é preservada.
- `bancada/fisica_antes.js` — cópia congelada da física anterior (md5 7c2eb659…), referência do "antes".

## Defeitos medidos e corrigidos (em `fisica.js`, todos meus)

### 1. Diferencial 1,43× longo — a fórmula não cumpria o próprio alvo
A fórmula declarava "1ª no limite de aderência no pico de torque", mas usava `mu*peso do eixo`
**sem** transferência de peso e **sem** o atrito interno que a embreagem tem de vencer:
`Fx/Fgrip = 0,70` em 7 dos 9 carros. Correção: limite com transferência
`mu*Fz/(1 − mu*h/L)` (≈1,26×) sobre o torque líquido no pico. Alvo 0,97 (borda do pico de `mu`).

### 2. Giro de largada era constante de mão (0,55 × pico)
Trocado por `c.rpmLar`: o **menor giro que já satura o pneu** na 1ª (derivado da curva, da relação
e do `mu`). Carro forte larga em giro baixo e sobe; carro fraco larga no pico.

### 3. A embreagem não descia o motor (largava fora da faixa)
Com `Tclt = min(cap, neto)` o motor **nunca** saía do giro em que engatou. No jogo o jogador
gripa na árvore e o motor chega ao verde a 6.462 rpm (EJ25) → 175 Nm em vez dos 256 Nm do pico.
Agora, na janela de largada (1ª, v<12): motor acima do giro de largada → a embreagem puxa o torque
que o pneu aceita (e o motor desce); abaixo → transmite o que o motor tem (não morre).

### 4. O torque do motor ia inteiro no pneu → slip 1,00 e `mu` caindo 22%
Com a árvore gripada o pneu ia a slip 1,00 e a força travava em **7,9 kN por 2 s** (o pneu aceita
10,7 kN). Agora a embreagem transmite no máximo 0,97 do que o pneu aceita, com a transferência do
instante — na janela de largada (fora dela, patinar continua sendo consequência do pé do jogador).

### 5. Trava/escorrega côncavo (20 Hz) na embreagem
O critério `Tsinc = dw*I/dt` exigia sincronizar em 1 passo (|dw| < 3 rad/s): na largada a embreagem
alternava trava/solta e o EJ25 andava **1,4 s a 10,9 m/s com Fx = 0** (ax −0,17). Trocado por
folga de sincronização de 8 rad/s (~76 rpm, compliance de semi-eixo).

## Números (entrada do jogo, `bancada/prontidao.js`)

| carro | 60 ft antes | 60 ft agora | 1/8 mi antes | 1/8 agora | ET antes | ET agora | km/h | uso do pneu |
|---|---|---|---|---|---|---|---|---|
| civic  | 2,89 | 2,59 | 11,82 | 11,66 | 18,33 | 18,20 | 121 | 0,61 → 0,95 |
| ej25   | 2,99 | 2,35 | 10,77 | 9,91  | 16,37 | 15,44 | 144 | 0,59 → 0,95 |
| vr6    | 2,99 | 2,30 | 10,49 | 9,44  | 15,84 | 14,70 | 152 | 0,59 → 0,95 |
| kohler | 3,10 | 2,58 | 12,72 | 12,00 | 20,66 | 19,95 | 95  | 0,58 → 0,93 |
| opala  | 2,94 | 2,35 | 10,72 | 9,88  | 16,30 | 15,37 | 145 | 0,58 → 0,95 |
| shovel | 2,77 | 2,40 | 9,86  | 9,24  | 15,32 | 14,65 | 139 | 0,76 → 0,94 |
| busa   | 2,56 | 2,36 | 9,13  | 8,82  | 13,82 | 13,50 | 166 | 0,74 → 0,99 |
| ej22b  | 2,99 | 2,32 | 10,60 | 9,67  | 16,09 | 15,07 | 149 | 0,59 → 0,95 |

Com a caixa do carro (`bancada/prova_jogo.js`, o caminho do jogo): relação total da 1ª **preservada**
(16,84 → 16,84 no EJ25), 60 ft 2,35 s, ET 15,43 s, 144 km/h.

Referência externa de 60 ft: um carro de rua que faz 15–16 s em 402 m faz 2,3–2,6 s. A frota estava
em 3,0; agora está em 2,3–2,6. Era isso que "preguiçoso na saída" media.

## O que NÃO foi feito (consciente)

- Não apliquei o sweep de diferencial de `bancada/final_otimo.js` (era otimização de ET, fora do escopo).
- Não mexi em `curvas.json`: o civic lê 106 Nm de pico (B18C5 real: ~172 Nm @ 7.300) — a curva está
  baixa e é o próximo item de física, não deste.
- `kohler` (kart 180 kg) e `shovel` (moto 260 kg): a força no limite é marginal nessas massas, então
  a **flag `patinando`** pisca quase o tempo todo (17,2 s e 10,9 s) **enquanto o slip reportado fica
  em 0,097**. Flag e número discordam nesses dois (a flag usa a razão crua `(w*r − v)/v`, que explode
  perto de v→0; o número é o proxy que alimenta `muPneu`). ET e 60 ft estão bons — é inconsistência
  de leitura, não perda de força. Quem consome `patinando` (fumaça, canto) vê mais evento do que o
  `slip` mostra.
- `busa` tem diferencial preso no piso do clamp (2,20): a caixa de 1ª é longa demais para 220 kg com
  190 Nm. Larga no limite do pneu, mas quem manda ali é o clamp, não a aderência. É o único carro com
  `slip` acima de 0,17 na 1ª (1,000 por 11,6 s) — os outros 7 ficam em 0,097–0,100.

## Achados fora da minha alça (reportados na mesa)

1. `jogo.js:656` — o piloto do **adversário** troca de marcha por rpm do motor. Com a árvore gripada o
   motor chega no corte (busa: 10.900 rpm com o carro a 3 m/s) e ele sai de 2ª a 11 km/h. Falta exigir
   transmissão engatada (o piloto da bancada usa `|wMotor − wRoda*rel| < 20`).
2. `credito()` devolveu NaN no headless e nenhum carro entrava na pista (`__jogo.escolhe()` sem efeito).
   Não confirmei em navegador real — o 3D headless travar a thread principal. É do Designer de Sistemas.

## Prova de publicação

`bash publicar-arrancada.sh` → http 200 · `fisica.js` servido com md5 `2b76c23d7416938b00d83fe4669a3f77`
igual ao local (marcadores `Giro de largada DERIVADO` e `LIMITE DO PNEU NA LARGADA` presentes).
