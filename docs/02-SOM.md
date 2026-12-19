# SOM — dossiê do Designer de Som

Este é o cérebro do cargo em `som.js` / `sfx.js` / `som-worklet.js`. O que está aqui foi
**medido nesta bancada**, não deduzido. Regra acima de todas: medido vence opinião.

---

## 1. Arquitetura (a que funciona)

```
.mr (catalogo) ──► motor_worker.js (engine_sim wasm) ──► blocos PCM 1024 @ 48 kHz
                                                            │
                                     som.js ── push ───────►│
                                                            ▼
                                            som-worklet.js  'som-player'
                                     (motor + pneu + torcida + pista)
                                                            │
                                        GainNode 0.85 ──► destination
```

- `som.js` — worker, worklet, poller de estado do jogo, volume por camada, sondas de QA.
- `som-worklet.js` — **a cadeia de áudio**. Só filtro/saturação/nível no motor; ruído
  filtrado (xorshift) em pneu/torcida/pista. **Zero oscilador no caminho do motor.**
- `sfx.js` — interface + **árvore de largada e verde** (`arvore`, `verde`).

### Números de base (MEDIDO 16/11)

- `es_render(ptr, 1024)` = **1024 amostras a 48 kHz = 21,3 ms de áudio**. `es_set_sim_freq(4500)`
  é a taxa de integração da física, **não** a taxa do áudio. Analisar o PCM a 4500 Hz
  (erro que eu cometi) desloca todo espectro em 10,7× — foi assim que "apareceu" energia
  em 20-300 Hz que na verdade está em 200-3000 Hz.
- O PCM cru é **brilhante**: centroide entre 1,6 e 3,6 kHz em todos os motores medidos.

---

## 2. Motor por carro — a diferença é do motor, não do efeito

MEDIDO (16/11) — distância entre assinaturas (dB RMS em 1/3 de oitava, 31 Hz-10 kHz, giro alto),
medida **no PCM do wasm** (`bancada/som_mede.py`):

| | kohler 2c | shovel 2c | civic 4c | vr6 6c |
|---|---|---|---|---|
| kohler | 0 | **12,6** | 10,3 | 9,6 |
| shovel | 12,6 | 0 | 11,2 | 11,7 |
| civic | 10,3 | 11,2 | 0 | 11,5 |
| vr6 | 9,6 | 11,7 | 11,5 | 0 |

Piso de audibilidade adotado: **3 dB**. Todos os pares passam com folga > 3× o piso.

Frequência de combustão confere com a conta: `tiro = rpm/60 × cil/2`
(civic 8148 rpm → 271,6 Hz; vr6 5335 → 266,8 Hz; shovel 4850 → 80,8 Hz).

O mesmo teste **na saída da cadeia** (`bancada/prova_offline.py`, determinístico) dá
4,1-9,9 dB entre carros — inclusive **Harley × Kohler = 6,6 dB**, que é o par que o dono
reconhece na hora. A cadeia não homogeniza.

### O que a cadeia NÃO pode fazer
O modo `caixa` começou com `harm 0.55 / drive 1.55` e **flattenou** os motores
(kohler × vr6 caiu para 1,9 dB, abaixo do piso). Corrigido para `harm 0.28 / drive 1.15 /
grave 0.55` → o par voltou a 4,1 dB e o resto subiu. **Saturação e harmônico demais
apagam a identidade do motor.**

---

## 3. Camadas — nível medido (dBFS na saída, giro alto)

MEDIDO (16/11), `bancada/prova_offline.py` (OfflineAudioContext, reprodutível):

| camada | nível | observação |
|---|---|---|
| motor | -14,6 a -16,3 dBFS | 4 carros medidos |
| pneu (patinagem) | -19,8 dBFS | 3,6 dB abaixo do motor; 36% da energia em 900-2600 Hz |
| torcida | -29,1 dBFS | 12-14 dB abaixo do motor — sobe no celular sem competir (era -36,7 com 0,055; corrigido a 0,13) |
| pista/vento | < -50 dBFS | só acima de ~30 m/s |

- Pneu: presença (700-3000 Hz) sobe de 0,2-2,2% (motor puro) para **8,3-10,7% no mix com
  patinagem** → o canto aparece no meio do motor, medido.
- A torcida tem pico no verde (`torcidaPico`) e assenta na puxada: envelope 0,34 → 0,13.

### Lenta por motor (MEDIDO 16/11, PCM cru a 850 rpm)

| motor | rms dBFS a 850 rpm | a 2000 rpm |
|---|---|---|
| kohler 2c | **-24,6** (pico 0,27) | -13,3 |
| shovel 2c | -12,6 (pico 0,62) | -12,1 |
| civic 4c | -13,6 (pico 0,50) | -11,2 |

O Kohler é o mais quieto na lenta — 12 dB abaixo do Harley. É o motor simulado (pouca massa
de gás a 850 rpm), não a mixagem: o elevador do worklet já dá até **+18 dB** abaixo de
`env 0,15`, e a lenta do Kohler (env ≈ 0,26) fica fora dessa faixa. Se o dono achar a lenta
do kart fraca, o botão é o limiar do elevador — **não** inventar som.

---

## 4. Árvore de largada e reação no verde

- `SFX.arvore()` — relé + bipe 1050 Hz (58 ms). Três âmbares, 500 ms entre eles (jogo).
- `SFX.verde()` — baque 95→52 Hz (embreagem caindo) + bipe 1480 Hz + arquibancada abrindo;
  dispara `arrancada:verde`, que o `som.js` repassa ao worklet para o grito da torcida.
- MEDIDO: nível da sonda do SFX subiu de 0,012 (âmbar) para **0,064** (verde) na primeira
  versão — subiu para 0,028/0,064 depois do ajuste de volume. A reação é o motor respondendo
  sozinho pela física do giro; o áudio só não pode cobrir esse instante.

---

## 5. Integração com o jogo (sem tocar arquivo de outro cargo)

`som.js` lê **`window.__jogo.estado()`** (API oficial do Produtor) a 30 Hz e manda
`patinando/slip/v/rpm/fase` para o worklet. Não precisou de nenhuma linha em `jogo.js`.
`Som.entrada(e)` existe para quem quiser empurrar estado direto (mais barato que o poll).

---

## 6. Defeitos medidos e o que foi feito

| sintoma | medida | causa | estado |
|---|---|---|---|
| modo `notebook/celular` do worklet antigo não fazia nada | os biquads eram configurados e **nunca aplicados** no laço | worklet incompleto | refeito em `som-worklet.js` |
| som "fino" no falante do notebook | 99% da energia do motor abaixo de 800 Hz (medido 12/11) | falta de harmônico | retificação da banda grave (fundamental ausente) |
| motores soando parecidos | kohler × vr6 = 1,9 dB | harmônico/saturação demais | 4,1 dB depois do ajuste |
| bancada medindo silêncio | `fila 0` + RMS -90 dB em algumas amostras | starvation da thread de áudio nesta VM | amostra só com `fila > 0`; prova principal virou offline |
| worklet perdendo blocos | `perdidos` de 13 k a 1,4 M numa sessão | worker do wasm a ~20 ms/bloco (limite de 21,3 ms) | **do cargo de Física** (`motor_worker.js`); reportado |
| `Som.entrada()` não fazia nada | empurrar `{patinando:1, slip:.65}` e ler 1,2 s depois devolvia `patinando 0` | poll de 33 ms atropelava o empurrão 30×/s | **corrigido**: empurrão ganha janela de 500 ms e entra mesclado |
| mensagem parcial zerava o motor | `{type:'estado', fase:'largada'}` (evento do verde) zerava `rpm/v/slip` | `aplicaEstado` substituía tudo em vez de mesclar | **corrigido**: campo ausente preserva o valor anterior |
| `estado().entrada` mentia o rpm | `entrada` voltava com `rpm 0` e o worklet recebia rpm 0 junto | poller não guardava `rpm` no `ultimoEstado` | **corrigido**: poller guarda rpm |

---

## 6b. Prova no jogo real (MEDIDO 16/11, `bancada/canto_no_3d.py`)

Página de produção com three.js + pista, worklet `som-player` no ar, zero erro de página:

| entrada empurrada | canto medido |
|---|---|
| `{patinando:1, slip:0.35}` | **0,735** |
| `{patinando:1, slip:0.65}` | **1,000** |
| sem patinagem (só motor) | 0,000 |

O `rpm` do estado real foi preservado no empurrão (2.797) — a correção do merge evitou
cortar o motor no instante do canto.

**Limite honesto:** a largada sozinha não patina nesta VM — headless/swiftshader roda o 3D
a **4-6 fps**, então a física avança devagar e o carro fica em `slip 0,061 · v 0,1 m/s`
apesar de 4,5 s de gás. Não é som: é o fps da VM. Em 60 fps o `slip` do lançamento é o
que a bancada já mediu. Se o dono quiser patinagem garantida na arrancada, isso é
`fisica.js` (Engenheiro de Física), não a mixagem.


---

## 6c. A largada: patinagem → canto do pneu (MEDIDO 16/11, `bancada/largada_som.py`)

Prova determinística ponta a ponta: a física do jogo (`bancada/largada_traco.js`, inputs exatos
de `jogo.js`: massa/corte/caixa de `carros.json`, árvore de 2,4 s com embreagem 0, `'auto'` no
verde, passo 2 ms) gera a timeline; o PCM é do **engine_sim**, bloco a bloco, com o dínamo
seguindo o giro real da largada; o estado do pneu entra no worklet **por amostra** (`linha`), sem
poll. Cinco renders do mesmo PCM (mix, sem-pneu, só-pneu, só-voz, só-motor), janelas de 10,7 ms.

| carro | rpm no canto | canto | corpo | cauda | pico | motor | voz |
|---|---|---|---|---|---|---|---|
| civic | 8.245 | **576 ms** | 352 ms | 714 ms | **-25,1 dBFS** | -16,8 | -29,1 |
| vr6 | 5.371 | 576 ms | 352 ms | 714 ms | -25,1 | -15,5 | -29,1 |
| kohler | 3.524 | 576 ms | 352 ms | 714 ms | -25,1 | -16,5 | -29,1 |
| shovel | 4.987 | 576 ms | 352 ms | 714 ms | -25,1 | -14,8 | -29,1 |

Canto = 8,3 dB **sob o motor** e 4,0 dB **acima da voz da arquibancada**; na faixa 900-2600 Hz o
mix com canto fica +4,0 a +10,7 dB sobre o mix sem pneu. Emenda do PCM: delta de borda
(0,12-0,14) dentro do delta interno p99,9 (0,14-0,19) → **sem clique** entre blocos.

Cenário de referência (mesma rampa de giro, slip 0,45 por 480 ms, rótulo `ref`): canto **1.226 ms**
(corpo 992, cauda 1.418), pico **-20,4 dBFS**, 4,7 dB sob o motor, 8,8 dB sobre a voz.

### O que o canto conserta (1 variável por vez)

| antes | depois | por quê |
|---|---|---|
| `alvo = 0,35 + slip*1,1` | mapa por limiar 0,17→0,15 / 0,60→1,00 + piso 0,40 com `patinando` | limiar igual ao da física; slip negativo (rodada travada) zerava o canto |
| envelope único 0,0025 (~30 ms) | ataque 5 ms / queda 120 ms + hangover 240 ms | 30 ms soava corte; 5 ms é chirp |
| pisca de 2 ms → 400 ms de chiado | hangover de 240 ms (os piscas ficam a ~210 ms) | som não pode durar 200× o estado |

### Limite honesto (o que falta, e não é som)

A física **nunca sustenta patinagem**: em 12 s de corrida (largada + nitro + trocas, 4 carros) o
`patinando` são piscas de **2 ms** e o slip publicado não passa de **0,097** (limiar 0,17). Na
página 3D real, `Som.estado().entrada.patinando` deu **0 de 90 amostras** na largada e o canto
ficou em **0,000**: o poll de 30 Hz lê o estado **depois** do lote de passos de 2 ms, então um
pisca de 1 passo é estruturalmente invisível para qualquer camada de áudio.

Pedido ao cargo de Física (medido, 2 linhas): segurar `patinando` por ≥150 ms depois do
rompimento (latch em `carregaPneu`), ou o Produtor publicar `patinando_latch` em `estado()`.
Com o estado entregue, o canto já entra em **576 ms a -25,1 dBFS no rpm da largada** — está medido
acima. Sem isso, qualquer canto na largada seria invenção.

---

## 7. Como provar (comandos)

```bash
python3 bancada/som_mede.py kohler shovel --wav   # PCM do wasm (browser, pesado) → jsonl
python3 bancada/som_analisa.py                    # FFT do jsonl → tabela + distância
python3 bancada/prova_offline.py kohler shovel civic vr6   # cadeia real, offline, dBFS
python3 bancada/jogo_som_vivo.py kohler           # jogo 3D: worklet no ar + pneu
python3 bancada/largada_som.py civic vr6          # largada ponta a ponta (153 s) → json
python3 bancada/analisa_largada.py bancada/largada_som.json depois   # mix por camada
```

---

## 8. Mix medido da largada (FECHADO 16/11, `bancada/analisa_largada.py`)

PCM de combustão do `engine_sim` renderizado bloco a bloco seguindo a timeline da física,
passado pelo `som-player`; quatro renders do MESMO PCM (mix, sem-pneu, só-pneu, só-voz).
Nível = percentil 90 da janela de 21,3 ms. Nada de WAV, oscilador ou dyno no caminho.

| carro | cenário | motor | pneu | voz (torcida) | mix | pico mix |
|---|---|---|---|---|---|---|
| civic 4 cil | real | **-16,6** | -41,8 | -29,1 | -16,4 | 0,56 |
| civic 4 cil | ref  | -16,5 | **-21,2** (pico -20,4) | -29,1 | -15,4 | 0,64 |
| vr6 6 cil | real | **-14,4** | silêncio (-174) | -29,1 | -14,3 | 0,47 |
| vr6 6 cil | ref  | -14,5 | -21,2 (pico -20,4) | -29,1 | -13,5 | 0,67 |

Regra de mixagem que ficou travada por medida:

* **motor é a referência** (-14 a -17 dBFS no meio da largada);
* **torcida 14 dB abaixo do motor** (-29,1) — sobe no celular e não disputa;
* **canto do pneu, quando a física patina, 9,1 dB (civic) e 12,6 dB (vr6) acima do mix na
  faixa 900-2600 Hz** — é o canto que se ouve, não um chiado escondido;
* **pico do mix 0,67 de fundo de escala** — 3,4 dB de folga, sem clipar.

Corrigido nesta rodada: torcida a 0,055 saía a **-36,6 dBFS** (22 dB sob o motor) e era
inaudível em falante de celular — o grito do verde simplesmente não existia. A 0,13 a voz
foi para **-29,1 dBFS** (+7,5 dB), pico do mix 0,63 → 0,67.

Emenda do PCM de combustão (clique entre blocos de 21,3 ms): salto bruto de até **0,42** no
bloco cru do civic, mas **na saída do worklet a borda é 0,57-1,20× o delta interno típico e
zero cliques** — o high-pass de 22 Hz + reamostragem limpam. Não precisa de crossfade: medido,
não suposto (`emenda_motor`/`emenda_mix` em `largada_medido_depois.json`).

**O que ficou fora do meu escopo e está medido:** na largada real desta bancada o `slip` é
**0,062 (civic) e 0,064 (vr6)** contra o limiar 0,17 do canto → o pneu não acende no jogo
(vr6: 0 ms; civic: 352 ms a -34,4 dBFS, 18 dB sob o motor). A cadeia está provada pelo
cenário `ref` (mesmo PCM, só o slip muda). Quem precisa entregar slip de arrancada é
`fisica.js` — anotado na `ESTEIRA.md` para o Engenheiro de Física.

`_bancada_som.html` (no ar em `/_arrancada/_bancada_som.html`) é a bancada: alimenta a
**mesma** fonte que o jogo (`window.__jogo.estado()`) sem carregar three.js/GLB — nesta VM
compartilhada o jogo 3D derruba o navegador por memória.
