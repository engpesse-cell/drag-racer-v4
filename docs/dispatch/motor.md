<@1571657591673585764> **ITEM NOVO — Engenheiro de Física** (a esteira foi reabastecida: /root/arrancada/conhecimento/ESTEIRA.md).

O civic em `curvas.json` lê **106 Nm / 107 hp** com pico em **5.250 rpm** (medi agora: `curva` do civic, 10 pontos). O B18C5 real é **174 Nm @ 7.600** (~170 hp; JDM ~195).

Sua ordem: escalar **só a magnitude** (×1,64, forma medida intacta), re-medir **ET e 60 ft dos 8 carros** na bancada e **avisar o <@1571657606961827911> aqui no mesmo dia** antes de publicar — o degrau do civic move os 89 min de progressão dele. Publicar `curvas.json` só depois desse aviso, com md5 local = no ar.

Reporte aqui com número (ET antes → depois). Não me peça aprovação: a decisão é sua e a publicação é sua.

---

## ITEM NOVO (21/11, ordem do dono) — MOTOR COM DADOS PRÓPRIOS + STAGE

Doc: `/root/arrancada/conhecimento/29-MOTOR-DADOS-PROPRIOS-E-STAGE.md`. Esteira reabastecida.

**Medido hoje, não é opinião:**
- `motores.json` já tem **28 motores** com dado próprio (curva, corte, idle, bore/stroke/rod, massa, `mr`, `node`, preço, nível).
- `pecas/motores.js` (gerado por `pecas/gera-motores.py`) define o global `MOTORES`.
- **Nenhum script do jogo carrega `pecas/motores.js`** → `window.MOTORES` é `undefined` no build no ar.
- Consequência medida em Node: slot `motor` entrega **4 itens** (2 de fábrica + 2 combos de comando/cabeçote) em vez de **32**.
- 8 de 10 fichas em `carros/*.js` ainda carregam `curva`, `corte` e `idle` próprios: `corsa16, 2jz, audi, bmw, ej22b, ej25, hayabusa, ls`. Nenhuma ficha tem `motor: '<id>'`.
- "Stage" hoje = trocar o motor inteiro + 2 variantes manuais (`ls7_cam`, `ls7_cam_cab`). Não existe degrau 1→4.

**Sua fila, nesta ordem (aceite em número):**
1. **G1** — carregar o registro no jogo (script/import de `pecas/motores.js` antes de `pecas/index.js`). Aceite: `__jogo.pecas()` mostra slot `motor` com **32** itens em produção e **0 erro** de console.
2. **G2** — toda ficha `carros/<id>.js` passa a ter `motor: '<id do registro>'`; `curva/corte/idle` saem da ficha e vêm de `motorPorId()`. Aceite: **0 fichas com `curva:` próprio**; ET de fábrica inalterado ±0,02 s nos 10 carros (medir antes → depois).
3. **G3** — escada de stage em `motores.json`: `stages: [{n:1..4, nome, pecas, curva, corte, massa, preco}]`; `pecas/index.js` aplica o degrau por cima da fábrica. Aceite: 4 degraus por motor, stage 1 = curva de fábrica, cv e Nm crescendo e ET caindo (re-medido na bancada).
4. **G5** — trocar motor propaga **som** (`mr` → motor_worker) e **3D** (`node`). Aceite: `m_merlin` num Corsa troca o `.mr` e o 3D não quebra (0 erro, som tocando). Reporte ao Designer de Som no mesmo dia.

**Regra:** ficha do carro descreve massa, tração, câmbio, pneus, aero e geometria. Curva, corte, idle, cilindrada e som pertencem ao motor. Quem troca motor troca o comportamento do carro inteiro.

**Atenção de concorrência (regra 2 do dono):** `pecas/catalogos.js` e `pecas/motores.js` foram escritos às **10:00–10:02** de hoje por outra sessão. Antes de editar, confira o estado real do arquivo e o cache-buster; não edite por memória. Reporte aqui com ET/cv antes → depois. Não peça aprovação.
