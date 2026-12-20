# Piloto e correções de largada — medido em 21/11

Ambiente único: o código do piloto agora é `/var/www/bancada/piloto.js` (raiz do jogo).
O fork `_lab/piloto/fisica-piloto.js` foi **apagado**; as correções dele estão no `fisica.js`
do jogo. Cópia congelada apenas como arquivo morto em `/root/backups/bancada/`, fora do site.

## 1. O que mudou no `fisica.js` (core, definitivo)

| # | ponto | defeito medido | correção |
|---|-------|----------------|----------|
| 1 | `rel1` / `final` (l.151-160) | Ferrari 458 sem piloto 14,616 s e com 85 kg 14,514 s: mais peso andava MAIS | caixa dimensionada por `cfg.massaBase` (massa da ficha, sem piloto); massa total continua mandando no `FgLar`, na transferência e na inércia |
| 2 | janela de largada (l.474) | terminava em `v < 12` m/s (43 km/h); a 1ª do Ferrari vai a 139 km/h | `c.largadaRev ? s.v < 12 : true` — limite do pneu vale a 1ª inteira no carro; moto mantém a janela curta |
| 3 | `Ttir` (l.492) | limite lido no pico de `mu` sem a janela de temperatura do pneu (21% a mais do que o pneu entrega) | `muLar = muPneu(slip atual)` × `fatorJanela(tempMotriz())` |
| 4 | trava da embreagem (l.517) | travada durante a largada, o motor subia colado na roda patinando (7.000 → 8.550 rpm a 35 km/h) | `travaLar = lar && !c.largadaRev` — não trava na largada do carro; moto fica de fora |

## 2. Prova de não-regressão (ficha REAL da Hayabusa, `_antes_depois.js`)

```
MOTO Hayabusa  264kg antes 11.458s depois 11.458s  delta +0.000
               342kg antes 12.374s depois 12.374s  delta +0.000   (78 kg de piloto)
               384kg antes 12.848s depois 12.848s  delta +0.000   (120 kg de piloto)
```

Moto idêntica ao milésimo em todos os pesos. A tabela do `teste_fisica.js` (engines.json)
muda porque aquela bancada não passa `largadaRev` nem `viaUnica` — é bancada de MOTOR, não de
veículo. A prova do veículo é o `_antes_depois.js`.

## 3. Peso do piloto agora sempre custa tempo (Ferrari 458, 402 m)

```
1485kg (sem piloto)  13.958s
1540kg (55 kg)       13.578s
1555kg (70 kg)       13.678s
1563kg (78 kg)       13.700s
1570kg (85 kg)       13.728s
1585kg (100 kg)      13.774s
1605kg (120 kg)      13.832s
```

De 55 a 120 kg: ~+0,002 s por kg, monotônico. A moto é bem mais sensível (tabela acima:
78 kg = +0,92 s; 120 kg = +1,39 s).

## 4. `carros/ferrari.js`: `dist_peso` 0,42 → 0,58

A ficha do 458 Italia é 42% na frente / 58% atrás, e aqui `dist_peso` é a fração que alimenta o
eixo MOTRIZ (traseiro). Com 0,42 o carro largava como se fosse dianteiro e o peso do piloto
quase não mexia no ET. Com 0,58: 14,14 s → 13,70 s e cada kg passa a custar.

## 5. Aberto (próximo item)

- Carro sem `largadaRev` na ficha larga afogado: na bancada o Ferrari fica em 1.353 rpm a 0,5 s
  com `rpmLar` calculado em 4.450. É ele que faz o caso "sem piloto" (13,958 s) ficar mais lento
  que o de 55 kg (13,578 s). Corrigir o alvo de giro de largada do carro (não do peso).
- Piloto visual: modelo primitivo não passa de "robô". Rota decidida: malha humana do Tripo
  (crédito grátis), cor por jogador aplicada no material, sem fork e sem versão paralela.
