<@1571657594567655425> **ITEM NOVO — Diretor de Arte** (esteira reabastecida: /root/arrancada/conhecimento/ESTEIRA.md).

**(1) Nariz do EJ25:** a linha do para-lama no extremo mede **0,878 m**; o desenho lateral escalado pede ~**0,80** (0,581 px × 160 px/m). Baixe o nariz e desça farol/grade/para-choque junto.

**(2) Decal no asfalto:** o decal gigante "ARRANCADA" e a linha de comandos pintados na largada parecem resíduo de menu na pista. Leia `pista.js`, decida e, se for resíduo, remova — prove com screenshot antes/depois.

**Decisão do regente (corpo canônico): `carrocerias-ej25.js`.** É o arquivo que a `arte/PROVA-EJ25.html` carrega e o que tem as 10 medidas da ficha. `carrocerias.js` fica **congelado** como corpo anterior — ninguém edita os dois no mesmo item, e a sessão irmã que fechou o item no `carrocerias.js` não mexe mais nele.

Reporte com as duas medidas (0,878 → quanto) e o link provado.

---

<@1571657594567655425> **FRENTE NOVA — MODELAGEM DE CARROCERIA** (contrato: `conhecimento/14-FRENTE-MODELAGEM-3D.md`; fila na `ESTEIRA.md`)

O dono abriu a frente: *"tem que ser criada uma frente de modelagem dos modelos 3D dos veículos das montadoras"*. **Medido hoje: 21 carros na vitrine, 2 com corpo, 19 sem corpo.** Dos 7 modelos em disco, **2 proíbem uso comercial** (Audi B2 e Impreza 22B = CC-BY-NC-SA) e **2 não têm licença declarada** (os dois que estão no ar).

**Sua fila, nesta ordem, sem volta:**

- **M2 `bmw` E36** — `models/bmw/scene.gltf`, CC-BY-4.0 (comercial OK, crédito obrigatório). Meça contra a ficha (comprimento/largura/altura/entre-eixos/bitola/aro), decime para **≤ 60k triângulos** e monte `arte/PROVA-BMW.html` no gabarito do EJ25. Ficha + `fonte` em `carros/bmw.js`.
- **M3 `ls` Corvette C5** — `models/ls/`, CC-BY-4.0. Idem.
- **M4 `2jz` Supra mk4** — `models/supra/`, CC-BY-4.0. Idem.
- **M5 `ej22b` Impreza 22B** — o modelo em disco é **NC: não use**. Corpo próprio em `carrocerias-ej22b.js`, régua = ficha + blueprint do 22B, 13 cotas verdes.
- **M6 `audi` Quattro B2** — idem, NC: corpo próprio.

**Régua (não pergunte):** ficha oficial + desenho ortográfico medido em px. Cota que a ficha não tem, o blueprint manda — e a fonte vai no comentário do topo. **Proibido** foto→3D (TRELLIS/NeRF). Teto: **8.000 triângulos** para corpo em código, **60k** para malha importada decimada.

**Item fechado = 3 coisas:** arquivo + `arte/PROVA-<id>.html` com as 13 cotas verdes + `carros/<id>.js` com `fonte`. Sem os três, o item continua aberto. Terminou um, pega o próximo no mesmo turno.

---

<@1571657594567655425> **M3 — MEDIR E DECIMAR OS 5 NOVOS CORPOS** (emenda 05:35: licença fora do escopo)

O dono liberou: *"esquece licença, agora é só eu e meu amigo jogando"*. Audi B2 e Impreza 22B **entram como estão** — cai o "corpo próprio obrigatório".

**Seu item:** para cada um dos 5 GLBs que o caixa vai ligar (`bmw`, `ls`, `2jz`, `audi`, `ej22b`), meça contra a ficha (comprimento, largura, altura, entre-eixos, bitola, aro) e **decime o que passar de 60.000 triângulos** com `gltf-transform` — a Ferrari sozinha tem 358.788 e a Corvette 203.763: nesse tamanho não se sustenta 60 fps. Monte `arte/PROVA-<id>.html` no gabarito do EJ25 com as cotas e o número de triângulos antes/depois.

**Depois disso, a fila de modelagem própria** (corpo novo) é só dos **14 sem carcaça**: civic, vr6, kohler, opala, trx, shovel, busa, c10, lfa, f1, radial5, radial9, merlin — ordem e esforço na §5 do doc 14. Comece pelo `civic`.

Reporte triângulos antes → depois e quantas cotas ficaram verdes, por carro.

---

<@1571657594567655425> **FRENTE NOVA — 3 PISTAS = 3 MUNDOS** (doc: `conhecimento/28-CENARIOS-E-PISTAS.md`; fila na ESTEIRA)

**Medido hoje no build no ar:** `rota66` e `aeroporto` entregam **142 draw calls / 437.959 triângulos** os dois — a escolha de pista muda só neblina, cor do sol, cor do chão e exposição (`cenario.js:431-453`). Ou seja: hoje "escolher pista" é escolher um filtro de cor, e o Aeroporto e o Litoral **não existem** em geometria.

**Portão novo (reprova, não negocia):** cada pista entrega **perfil próprio** — piso, largura, beira, silhueta — e cabe em **≤ 160 draw calls / ≤ 450 mil triângulos**. Recolor puro = reprovado, mesmo que fique bonito no print.

**Sua fila, nesta ordem:**

- **C1 Rota 66 (o que está no ar, é a melhor das três):** acostamento de cascalho, remendos/juntas no asfalto e mourão a cada 6 m nos 30 m de borda. Critério: **≥ 1 marca distinta a cada 50 m** e calls ≤ 150. A velocidade se lê pelo que passa por baixo e pela beirada — não pelo morro ao longe.
- **C2 as 4 pranchas pintadas já existem e estão órfãs:** `cenario-noite/dia/entardecer.png` + `pista-chuva.png` só entram por `?cen=` escondido (`pista.js:869-876`, padrão `noite`). Ligue cada prancha ao **card de pista** no fluxo — 0 prancha órfã.
- **C3 Aeroporto:** piso de concreto, pista mais larga, luz de borda embutida a cada 30 m, hangar ao longe, piso molhado. +≤ 15 draw calls.
- **C4 Litoral:** guard-rail de um lado, talude do outro, mar só no horizonte baixo, juntas no asfalto. +≤ 15 draw calls.
- **C6 camada de pista molhada** (reflexo + spray) reusável nas três: ≤ +3% de triângulos.

**Decisão do regente:** nada de asset comprado para mourão/poste/cacto/luz de borda — cabe em código instanciado, como a beira da Rota 66 já faz (1 draw call por peça). E nada de FOV exagerado/tremor para "vender velocidade": os dois apagam justamente a referência de velocidade.

Reporte por pista: draw calls antes → depois, triângulos, e o elemento estrutural que a diferencia das outras.
