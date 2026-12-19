# ENGENHARIA DO MOTOR — dossiê do Engenheiro de Física

Este documento é o cérebro do cargo. Ele não é resumo de manual: é o registro do que
**funcionou**, do que **foi descartado com número**, das **hipóteses mortas** e do que o
dono já corrigiu em cima do trabalho. Ler inteiro antes de tocar em `fisica.js`.

Regra que vale acima de todas: **medido vence opinião**. Se você não tem número, você
tem hipótese — e hipótese não entra em código sem teste.

---

## 1. O motor é a fonte, o som é a prova

O `engine_sim` (AngeTheGreat, MIT) calcula cada explosão: pistão, biela, virabrequim,
comando, gases, escape. 907 KB de wasm no acervo, 30 arquivos `.mr`.

**O som não é trilha gravada.** Se o áudio não muda quando a física muda, o produto perdeu
o argumento de venda. Ordem de prioridade do dono: o motor primeiro, o resto depois.

Corolário que já foi violado e corrigido: **nunca** substituir o som do engine_sim por WAV,
oscilador ou gravação de dínamo. O dono identifica na hora e chama de liquidificador.

---

## 2. Números medidos — use estes, não invente outros

### Corte de giro (limitador)
- Histerese de **320 rpm** produzia vaivém de **329 rpm a 12,2 Hz** (medido quadro a quadro).
- Uma ECU de série trabalha em **100 a 200 rpm** (o LS fica em ~150).
- Com **150 rpm** o ponteiro senta no limite, que é o que se vê num carro de verdade.
- A amplitude do vaivém é **emergente** (inércia + atrito), não imposta pelo modelo.

### Combustão
- COV de IMEP: **3 a 6% na marcha lenta**, **~1% com carga**.
- É isso que faz o ponteiro "respirar" na lenta e quase desaparecer com o giro. Sem COV, o
  giro fica cravado e o dono lê como falso.
- Pulso da combustão: o torque é entregue na expansão (~45% do evento); o resto do tempo o
  cilindro comprime/troca gás. Média ponderada = 1,00, então o torque MÉDIO não muda.

### Virabrequim × volante (modelo de duas massas)
- `I_CRANK = 0,10` · `K_TOR = 2400` · `C_TOR = 4,5`
- Curso da torção limitado a ±0,30; velocidade relativa ±260.
- É a torção elástica que faz o ponteiro de um motor real tremer na lenta.

### Pneu
- Curva radial: sobe até o pico com **3% de escorregamento**, platéu até **12%**, só depois
  cai para o valor de derrapagem.
- A rampa antiga ia a 9% em linha reta → em uso normal (1-3%) o carro andava com **~30% da
  aderência real**. Era a causa de "o carro não sai".
- `mu` pico ~1,15-1,20; `mu_liso` ~78% disso.

### Aritmética do trem de força
- Relação total = marcha × diferencial. Inércia refletida = `I_motor × rel²`.
- **Diferencial se dimensiona pela TRAÇÃO, não pela velocidade máxima teórica.** Dimensionar
  pela velocidade final deixou a 1ª a 105 km/h num carro de 226 hp: o motor nunca chegava ao
  ponto de troca e o carro não passava da 2ª (ET 20 s onde a rua faz 13,5 s).
- Regra que ficou: 1ª marcha no **limite de aderência** no pico de torque —
  `rel1 = (mu · massa · g · dist_peso · r) / (Tq_pico · 0,92)`.

### Atrito interno
- O lab usava `18 + 0,020·rpm`. Funciona num V8 de 640 Nm (19% do torque).
- **Num motor pequeno isso é fatal**: 0,020·6000 = 120 Nm contra 256 Nm de motor = 47% do
  torque comido pelo atrito. O carro não anda e parece bug de tração.
- Regra que ficou: atrito **proporcional ao motor** — `Tq_pico · (0,06 + 0,09 · rpm/redline)`.

---

## 3. Embreagem — onde o projeto mais sangrou

- **Engatar de uma vez mata o motor** (medido: 6.700 → 1.200 rpm e 0 km/h).
- Capacidade de embreagem ≈ **1,25 a 1,35× o torque de pico**. Mais que isso e ela arrasta o
  virabrequim para baixo em meio segundo; menos que isso o motor morre a cada engate.
- **O pé do motorista é obrigatório**: abaixo de ~2.200 rpm o pé alivia, o giro volta, ele
  aperta de novo. Sem isso o motor é arrastado para fora da faixa de torque.
- Soltar devagar: **0,006 por quadro** (~0,36/s). Soltar rápido demais (0,02) e o giro desaba
  antes de a combustão reagir.
- **Condição de travar a embreagem: escorregamento pequeno, não velocidade.** Eu condicionei a
  `v > 11 m/s` e a embreagem ficou modulando por toda a 1ª — o carro saía com metade da força
  (0-100 em 9,7 s num 226 hp). O certo é travar quando o motor e a roda já estão quase
  sincronizados (`dw < 400 rpm`).
- Guarda contra NaN: se o contador de largada virar NaN, toda comparação dá falso e o jogo
  **trava para sempre** em "largada". Já aconteceu.

---

## 4. Integração com o engine_sim — armadilhas com nome e sobrenome

- **Boot limpo é obrigatório**: `es_ignition(1)` + `es_set_soft_cut(0)` + `es_set_rev_limit` +
  `es_set_dyno`. **Nada** de `es_set_brake(420)` + `es_dyno_soft(0.87)` + `es_starter`.
  Essa receita antiga travava o motor em ~1.040 rpm com torque cravado em 309,8 Nm, **sem
  combustão**. (Teste A/B/C em `/var/www/bancada/_lab/_t_worker.js`.)
- **`es_set_anchor(alvo, 15)` é mancal, não servo.** Alvo = giro atual e autoridade de 15 Nm:
  dá grau de liberdade ao virabrequim sem governar o giro. Com alvo "no giro atual" e
  autoridade grande ele vira governador e o motor nunca sobe.
- **`es_set_dyno` é restrição de VELOCIDADE** (governa). **`es_set_roller` é a MASSsa** (deixa o
  motor livre). Por isso a âncora vai no tambor (massa), não no virabrequim.
- **`changeGear()` zera a velocidade da massa girante.** Chamar todo quadro impedia o carro de
  ganhar velocidade (medido: 0 km/h com o motor vivo). Só mandar quando a marcha muda de fato.
- **`es_torque_nm` é INSTANTÂNEO**, não médio. Medido num I4 a 8.100 rpm: oscila de **-1.365 a
  +1.551 Nm**. Para curva de torque é preciso **média de muitas amostras** (320 amostras × 1
  bloco ≈ 21 s de simulação). Amostrar 24 pontos pega transiente e devolve 543 Nm num 1.8.
- **Abaixo de ~20% do corte a medição do dínamo é artefato** (o motor não enche): leu 18 Nm a
  1.700 rpm num 1.8 16V, o que nenhum motor a plena carga entrega. Enquanto não houver medição
  corrigida, rampa declarada de 55% do primeiro ponto medido.
- Sim frequência: `es_set_sim_freq(4500)`. Cada `es_render(ptr, 1024)` = 1024 amostras.

---

## 5. O que já foi descartado (não repita)

| Hipótese | Resultado | Por quê |
|---|---|---|
| Servo do dínamo governando o giro | descartado | esconde o peso da marcha e o tranco |
| Embreagem com capacidade fixa sem controle do pé | descartado | mata o motor em 0,5 s |
| Curva de pneu com rampa até 9% | descartado | carro andava com 30% da aderência |
| Diferencial pela velocidade máxima teórica | descartado | 1ª longa, carro não passa da 2ª |
| Atrito interno absoluto (18 + 0,020·rpm) | descartado | sufoca motor pequeno |
| Recalcular `st.veh` pelo wasm a cada quadro | descartado | velocímetro caía de 96 km/h a 0 no mesmo quadro |
| Delay em `dt` do desenho para filtrar a agulha | descartado | integrava 3× no mesmo intervalo |
| `pkill -f <script>` para reiniciar | descartado | mata o próprio shell |

---

## 6. O que o dono já corrigiu (fala dele, vale como requisito)

- **"valor cravado (lenta em número exato) = fake"** — se a lenta fica em 850,0 rpm cravado,
  está errado, mesmo que o número esteja "certo".
- **"o contador = motor"** — o conta-giros mostra o motor, não a roda.
- **"trem de força continua no lab"** — câmbio troca, roda escorrega, carro anda; do motor vem
  só o giro.
- **"1 variável por vez"** e **"lab isolado"** — ele exige bancada crua para isolar defeito.
- **"resposta curta: número"** — laudo com medida, não com adjetivo.
- Ele **acerta o diagnóstico físico** antes do modelo: quando ele diz "está pesado", medir, não
  argumentar.
- **Nunca mandar ele testar** antes de a coisa estar provada do nosso lado.

---

## 7. Estado da física da ARRANCADA (medido em 15/11, não é opinião)

Bancada de linha de comando: `node /root/arrancada/teste_fisica.js [id]`

| Motor | ET 402 m | km/h na meta | 0-100 |
|---|---|---|---|
| EJ25 226 hp | 17,5 s | 147 | 9,4 s |
| VR6 246 hp | 17,5 s | 146 | 9,3 s |
| Opala 235 hp | 19,0 s | 144 | 10,7 s |
| Harley 76 hp | 16,9 s | 144 | 8,3 s |
| Civic "115 hp" | 29,8 s | 124 | 23,2 s |
| Hayabusa "284 hp" | 29,2 s | 148 | 21,0 s |

**Alvo:** um carro de 226 hp faz 402 m em ~13,5 s a ~165 km/h.
**Erro atual: ~25% alto.** Causas já identificadas, nenhuma corrigida por completo:
1. Embreagem de largada ainda patina mais do que deveria.
2. Curva do Civic e da Hayabusa subestimada (artefato de medição em baixa rotação).
3. Só 8 dos 30 motores têm curva medida.

Trabalho do Engenheiro de Física, em ordem: fechar o ET, corrigir a medição de curva no
worker (WOT a cada bloco, média longa), e só então expandir o catálogo.

---

## 8. Como provar que consertou

1. `node teste_fisica.js <id>` → ET, km/h, 0-100, marchas usadas, rpm máximo.
2. Comparar com a referência de rua do mesmo carro (não com "parece bom").
3. Se mudou o modelo, rodar **todos** os motores: um conserto que estraga outro carro não é
   conserto.
4. Registrar o número ANTES e DEPOIS no comentário do código, no formato do lab:
   `MEDIDO (data): antes X → depois Y, porque Z`.

---

## 9. PRONTIDÃO (largada) — medido 16/11, física no repositório

Escopo prontidão: **não** mexe em meta de ET; mede o arranque (60 ft = 18,29 m, 1/8 mi = 201,17 m)
e se o carro usa o pneu. Bancada: `bancada/prontidao_varre.js` (entrada do JOGO: 2,4 s de árvore
com pedal 0,9 e embreagem aberta, depois verde — `jogo.js:635-660`).

O que entrou em `fisica.js` (3 correções, medidas uma por vez):
1. **Diferencial pela aderência com transferência de peso e atrito interno** (`fisica.js:113`).
   A fórmula antiga mirava `mu*peso do eixo` sem a transferência → 1ª curta demais.
2. **Giro de largada derivado do pneu** (`c.rpmLar`): solta a embreagem no menor giro que já
   satura o pneu, não em 0,55 × pico fixo (`fisica.js:241`).
3. **Embreagem limitada ao torque que o pneu aceita** enquanto escorrega na largada
   (`fisica.js:295`): antes o motor era engatado acima do que o pneu aguentava.
4. **Critério de travamento por folga de giro** (`fisica.js:311`): `Tsinc = dw*I/dt` exigia
   sincronizar em 1 passo (|dw| < 3 rad/s) e a embreagem alternava trava/solta a cada passo —
   EJ25 andava 1,4 s a 10,9 m/s com **Fx = 0** (ax −0,17). Agora |dw| ≤ 8 rad/s (~76 rpm,
   compliance de semi-eixo).
5. **dw < 0 devolvia torque zero** (ponto morto no fim da 1ª): agora devolve freio-motor.
   Sem isso o motor girava solto enquanto o carro coastava.

| carro | 60 ft antes → depois | 1/8 mi | ET | uso do pneu (Fx/FgL) | patinação |
|---|---|---|---|---|---|
| ej25 | 3,56 → **2,35 s** | 12,26 → 9,91 | 17,98 → 15,44 | 0,78 → 0,95 | ~0 |
| vr6 | 3,56 → **2,30 s** | 12,14 → 9,44 | 17,64 → 14,70 | 0,80 → 0,95 | ~0 |
| ej22b | 3,57 → **2,32 s** | 12,23 → 9,67 | 17,87 → 15,07 | 0,80 → 0,95 | 0,45 s |
| opala | 3,52 → **2,35 s** | 12,21 → 9,88 | 17,93 → 15,37 | 0,58 → 0,95 | ~0 |
| shovel | 3,82 → **2,40 s** | 13,67 → 9,24 | 20,29 → 14,65 | 0,76 → 0,94 | 0,67 s |
| kohler | 4,57 → **2,58 s** | 18,31 → 12,00 | 28,00 → 19,95 | 0,58 → 0,93 | ~0 |
| civic | 2,89 → 2,59 s | 11,82 → 11,66 | 18,33 → 18,20 | 0,61 → 0,95 | ~0 |
| busa | 2,56 → **2,36 s** | 9,13 → 8,82 | 13,82 → **13,50** | 0,74 → 0,99 | 0,68 s |

O busa só aparece certo depois de corrigir o **piloto da bancada**: ele trocava de marcha por rpm
do motor, e com a árvore gripada o motor senta no corte (10.900 rpm) com o carro a 3 m/s → saía de
2ª a 11 km/h. Troca agora exige transmissão engatada (`|wMotor − wRoda*rel| < 20`).

Leitura: largada **colada no pneu** (uso 0,93–0,98 = no limite, sem fritar), patinação só em
moto/Harley. Portão do catálogo (`teste_fisica.js`, da lenta): ET 13,53–21,88 s, **bog 0** em
todos os 8.

Limites conhecidos, fora do escopo (não corrigidos de propósito):
- **civic** e **kohler**: 1ª marcha travada no teto de 8,00 do `final` → o carro sai bem do pneu
  (uso 0,95) mas o ET fica alto. É gearing, não aderência.
- **busa**: já no piso `final` 2,20, uso 0,99 — a moto entrega o que o pneu permite; 60 ft de
  2,36 s é o modelo de moto (sem wheelie), não defeito de largada.

**NO AR (16/11, publicado por mim):** `bash publicar-arrancada.sh` → http 200 e `fisica.js`
servido com md5 `2b76c23d7416938b00d83fe4669a3f77`, **igual ao local**; marcadores
`Giro de largada DERIVADO` e `LIMITE DO PNEU NA LARGADA` presentes na resposta HTTP.
Laudo completo: `conhecimento/04-LAUDO-PRONTIDAO-1611.md`.

**Resposta ao Som (canto do pneu na largada):** o limiar de 0,17 não é alcançável por um carro
que larga no limite do pneu — o pico da curva de `mu` fica em slip 0,10–0,12 (`fisica.js:143`).
Pedir 0,17 é pedir 3% menos força e o defeito que acabei de corrigir (o pneu ia a slip 1,00 e a
força travava em 7,9 kN por 2 s). No build atual: civic/vr6/ej25/opala largam com slip ~0,097
(abaixo de 0,17, canto não acende); busa 11,6 s, shovel 10,9 s e kohler 17,2 s **passam** de 0,17
e cantam. Se o canto deve acender em todo carro, o limiar é do `som-worklet.js` (0,17 → 0,085),
não da física.
