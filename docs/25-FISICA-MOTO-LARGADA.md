# 25 — FÍSICA DA MOTO: largada, corte e círculo de atrito (medido)

Data: 21/11/2026. Arquivo: `/var/www/bancada/moto-fisica.js`. Testes: `pecas/teste_largada.js`, `teste_corte.js`, `teste_elipse.js`, `teste_direcao.js`.

## 1. O defeito que fazia a moto "não andar" — embreagem no corte

Traço da largada, antes (1ª marcha, gas 100%):

```
1,0s  28,7 km/h   fx = 2.432 N
4,0s 118,1 km/h   fx = 2.649 N   (rpm 10.600)
4,5s 101,9 km/h   fx = -6.320 N  (rpm 11.000, patinação -2,51)
6,0s  17,1 km/h   fx = -5.062 N
```

No corte a roda passa a girar **mais rápido** que o motor (`esc < 0`), a embreagem entra no
ramo deslizante e aplica **a capacidade inteira** (1,6x o torque de pico) como freio.
Resultado: 118 → 17 km/h em 1,5 s. A moto parecia travada/sem força.

**Causa raiz secundária:** `if (rpm >= FICHA.corte)` **nunca disparava**, porque o clamp de
`we` em corte deixa `rpm = 10999,9999`. Comparação de igualdade exata em ponto flutuante.

Correção: `rpm(st) >= FICHA.corte * 0.995`, e no corte o motor só pode frear a roda pelo
próprio atrito: `Tcl = -FICHA.Tfric` (45 Nm no virabrequim), não pela capacidade da embreagem.

Depois: 4,5s → **118,1 km/h, fx = -1.328 N** e a velocidade cai devagar (arrasto + atrito de
motor). É o comportamento real de quem fica na 1ª em cima do corte.

## 2. Círculo de atrito — inclinar gasta tração (o laboratório de inércia aplicado)

`Fx = raiz((mu*Fz)^2 - Fy^2)`, com `Fy = m*g*tan(lean)` repartido pela carga de cada eixo.

| Inclinação | Tração disponível |
|---|---|
| 0° (em pé) | 2.248 N |
| 22,9° | 2.018 N |
| 38,8° | 1.635 N |

Deitada a 39° a moto perde **27%** da tração. Antes deste acoplamento, deitada a 45° ela ainda
entregava 100% — por isso parecia "arcade".

## 3. Transferência de carga (já estava, agora medida)

344 kg com piloto, `Fz,d = mg·x/L − m·ax·h/L`:

| Condição | Dianteira | Traseira |
|---|---:|---:|
| Repouso | 1.687 N | 1.687 N |
| 1 s (28 km/h) | 740 N | 2.635 N |
| 3 s (89 km/h) | 364 N | 3.011 N |

78% da carga migra para a traseira na arrancada; a frente fica com 11%.

## 4. Liberdade lateral e colisão (provado no navegador)

`MOTO4.lane()` no jogo real: reta em 64 km/h → `lane 0` → toque de guidon à direita → `lane 1,26 m`
e a moto **fica** lá (não volta ao centro sozinha). Teste em Node (`teste_direcao.js`):

```
reto_100kmh           lane 0,00    lean 0°
guidon_direita_100    lane 7,40    lean 49°   BATEU NA MURETA (quedou 1,2)
guidon_esquerda_60    lane -7,40   lean -49°  BATEU NA MURETA
largada_0_em_3s       89,2 km/h
```

Parede em ±7,4 m (16 m de corredor), um impacto por contato, perde 38% da velocidade e cai
acima de 12 m/s.

## 5. Regras de manutenção

- Não recarregar `som.js` duas vezes: `<script>` estático + `carrega-jogo.js` criavam dois
  `window.Som` e o AudioContext virava lixo (o motor ficava pronto no worker e mudo na caixa).
  `carrega-jogo.js` agora pula o `som.js` se `window.Som` já existe.
- Tempo real de boot do motor: **38,6 s** na primeira carga (7,17 MB de wasm + .mr). A espera
  do `ligaAudio` foi para 25 s; ainda assim o primeiro pedido pode chegar tarde — medir antes de
  mexer.
- Cache-buster obrigatório em `moto-fisica.js` (`v=3`) e `som.js` (`v=6`).
