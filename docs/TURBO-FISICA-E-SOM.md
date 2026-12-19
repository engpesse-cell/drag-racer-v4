# TURBO — física e som no jogo (medido 18/11, 2ª opinião gpt-6.2-sol)

Pergunta do dono (18/11): *(a) "não tem como pesquisar a física por trás de uma turbina, todas
as variáveis envolvidas e criar os parâmetros?"* · *(b) "o som da turbina enchendo quando o carro
é forte, aquele apito quando solta o acelerador — o que o GPT sugere?"*

Resposta curta: **dá, e não precisa de multiplicador no torque.** Hoje falta uma peça só.

## 1. O que falta hoje (medido no código, não suposto)

| fato | arquivo:linha | consequência |
|---|---|---|
| o `engine_sim` **não tem turbocharger** | `grep -ri turbo src/` em `/root/esim-os` = 0 resultados | carro "turbo" do jogo é curva estática |
| a admissão puxa de **1 atm / 25 °C FIXOS** | `/root/esim-os/src/intake.cpp:87` e `:93` `m_atmosphere.reset(units::pressure(1.0, atm), celcius(25.0), mistura)` | não existe pressão de sobrealimentação em lugar nenhum |
| o corpo de borboleta é `k_flow = cos(plate·π/2)·InputFlowK` | `intake.cpp:78,90` | mexer aqui não cria boost, só afoga |
| a curva de torque do jogo é estática em rpm | `qa/modelo_turbo.py` + `curvas.json` | sem atraso, sem wastegate, sem queda no pé fora |

**O desbloqueio é 3 linhas**: pressão e temperatura **a montante** da borboleta passam a ser
variáveis (saída do compressor + intercooler) em vez de 1 atm/25 °C. Todo o resto — mais ar →
mais combustível → mais torque → mais vazão de escape → mais turbina — **já existe** dentro do
engine_sim. É a realimentação de verdade, não `curva × 1,4`.

## 2. Modelo de turbo que roda no dt do jogo (4 ms) — calibrado

`qa/modelo_turbo.py` (roda com `python3 qa/modelo_turbo.py`). Estado: **w** = giro do eixo.

| etapa | equação |
|---|---|
| compressor | `PR = 1 + K_PR·(w/W_MAX)²` |
| motor | `ṁ_ar = VE(rpm) · ρ(PR,T) · Vd · rpm/120` |
| escape | `ṁ_exh = 1,06 · ṁ_ar` |
| contrapressão | `PR_t = 1 + K_BP·(ṁ_exh/M_REF)²` |
| turbina | `P_t = ṁ_exh·cp_e·T3·η_t·(1 − PR_t^-((γe−1)/γe))` |
| compressor (potência) | `P_c = ṁ_ar·cp_a·T1/η_c·(PR^((γa−1)/γa) − 1)` |
| **eixo (o lag mora aqui)** | `dE/dt = P_t − P_c − atrito·w`, `E = ½J·w²` |
| wastegate | teto de giro `W_ALVO` que sustenta o boost alvo |
| BOV | no pé fora com boost: PR cai em ~0,15 s (o "pshh" e o surge do som) |

### Resultado medido

| rpm | boost (bar) | Nm | cv | eixo (mil rpm) | wastegate |
|---:|---:|---:|---:|---:|---|
| 1500 | 0,06 | 188 | 40 | 26,5 | fechada |
| 2000 | 0,18 | 212 | 60 | 47,4 | fechada |
| 2500 | 0,56 | 281 | 100 | 84,3 | fechada |
| 3000 | 1,05 | 365 | 156 | 115,3 | aberta |
| 3200 | 1,05 | **365** | 166 | 115,4 | aberta |
| 4000 | 1,05 | 358 | 204 | 116,0 | aberta |
| 6000 | 1,05 | 310 | **265** | 117,6 | aberta |
| 6500 | 1,05 | 291 | 270 | 117,9 | aberta |

Calibração contra a ficha do 22B: **363 Nm @ 3200 → modelo dá 365 (+0,5%)**;
**280 cv @ 6000 → modelo dá 265 (−5,3%)**. Threshold 2500 rpm · boost pleno 3000 rpm.
Spool até 90% do boost: **0,58 s a 3000 rpm**, 0,41 s a 3200, 0,12 s a 4500.

### A correção que a 2ª opinião trouxe (gpt-6.2-sol)

| eu tinha | GPT | efeito medido |
|---|---|---|
| `J_tc = 1,6e-4 kg·m²` | **2,0e-5** (faixa 1–4e-5, com fonte de rotor) | spool a 3000 rpm: **4,64 s → 0,58 s** (8×) |
| integrar `dw/dt = ΔP/(J·w)` | integrar **energia** `dE/dt`, sem dividir por w | estável perto de w→0 |
| pressão do plenum instantânea | volume de carga **4 L** com `dm/dt` próprio | transiente do pé fora |
| turbina "pr_t = pr^0,85" | orifício compressível + **contrapressão devolvida ao motor** | VE e torque sob carga |
| wastegate por flag | wastegate **0,055 kg/s** totalmente aberta (CdA ~200 mm²) | segura boost sem oscilar |

### Testes de aceite (números que o GPT deu, com fonte)

| teste | esperado |
|---|---|
| 0–100 km/h | 4,8–5,3 s (C&D mediu 4,7 s a 60 mph) |
| 402 m | **13,5 s a 162,5 km/h** |
| spool em 3ª (de MAP 0,7 bar(a) até +0,90 bar) | 0,5–1,2 s |
| queda de MAP na troca 2ª→3ª | 0,8–1,4 bar, recupera em 0,2–0,6 s |
| convergência (passo 1,0 → 0,5 ms) | variação < 1% no ET e no spool |

## 3. Som — camadas, com número

Demo isolada (sem motor) em `qa/turbo_demo.wav`, gerada por `qa/turbo_som_demo.py`.

| camada | banda / tempo | como é dirigida |
|---|---|---|
| **assobio** | **1ª ordem do eixo**, `N_tc/60` → **500 Hz (30 mil rpm) a 1,92 kHz (115 mil rpm)** | frequência = giro do eixo (fase contínua); ganho ∝ boost^1,3 |
| sopro (indução) | **1,5–7 kHz** (estudos: 5–7 kHz domina em gasolina) | ganho ∝ vazão de ar, **por baixo** do assobio |
| descarga (BOV) na soltada | **0,8–6 kHz**, ataque **5–20 ms**, cauda **80–250 ms**, **1 evento** por soltada | só com boost > ~0,4 bar |
| surge "stututu" (opcional) | **12–16 pulsos/s**, burst **0,35–3 kHz**, **3–5 pulsos** em 0,2–0,4 s, −3 a −5 dB por pulso | só quando não há recirculação suficiente |
| passagem das pás | **13–37 kHz** (8–11 pás × 100–200 mil rpm) | **não usar**: inaudível/cristalino — é o "dentista" |

Regras anti-erro (do dono já reprovadas: "dentista" e "aspirador de pó"):

- tom estreito **15–25 dB abaixo** do RMS do motor sob carga, e tem de **emergir com o boost**;
  se fica alto e constante, é dentista;
- sopro tem de **soar diferente no mesmo rpm com e sem carga**; se sobe só com o giro, é aspirador;
- soltada fora de boost = **zero eventos**;
- rampas de 20–50 ms em frequência e ganho (nunca degrau).

## 4. Custo (estimativa GPT, MVP base)

| ordem | entrega | horas |
|---:|---|---:|
| 1 | pass de áudio (assobio + sopro + descarga) com sinal provisório de carga | 3–5 |
| 2 | instrumentar ponte: torque e combustível sob P/T impostos, vazão na borboleta, P/T de escape | 4–8 |
| 3 | acoplamento do eixo, volume de carga, intercooler, contrapressão | 10–18 |
| 4 | wastegate + recirculação + calibrar os 2 pontos + ligar áudio ao estado físico | 6–10 |
| 5 | largada e trocas + convergência + validação | 6–12 |
| | **total** | **29–53 h** (+2–4 h do surge) |

Consulta completa (resposta bruta): `conhecimento/TURBO-FISICA-E-SOM-GPT.md`.

---

## 5. FEITO 18/11 — a admissão já aceita boost (wasm NO AR)

Patch (3 pontos):
- `include/intake.h`: membros `m_inletPressure` / `m_inletTempC` + `setInletPressure/setInletTemperature`.
- `src/intake.cpp:87,93`: `m_atmosphere.reset(units::pressure(m_inletPressure, units::Pa),
  units::celcius(m_inletTempC), ...)` no lugar de `1 atm / 25 °C` fixos.
- `esim_web.cpp`: `es_set_inlet(p_pa, t_c)`, `es_get_inlet_pa()`, `es_get_inlet_c()` — e os três
  entraram no `-sEXPORTED_FUNCTIONS` (sem isso a função compila e **não existe** para o JS:
  medido, `grep es_set_inlet engine_sim.js` = 0 na primeira build).

Prova no AR (`qa/chk_wasm_ao_vivo.py`, https://bancada.listerfy.com.br/engine_sim.js):

| grandeza | aspirado | com boost | comando |
|---|---:|---:|---|
| MAP | 1,014 bar | **2,066 bar** | +1,04 → medido **+1,052** |
| pressão na admissão | 101325 Pa | 206325 Pa | — |
| temperatura da carga | 25 °C | 50 °C | — |
| densidade do plenum | 1183 g/m³ | **1978 g/m³** (+67%) | teoria 1,67 (±1%) |
| es_load do motor real | 1 (ok) | — | — |

### Pitfalls medidos nesta rodada (custaram tempo)

1. **Função nova no C++ sem entrada em `-sEXPORTED_FUNCTIONS` = função inexistente no JS.**
   Sempre conferir `grep -c "es_set_inlet" engine_sim.js` depois do build.
2. **Ordem de argumentos no `evaluate` do Playwright**: `medir(p_pa,t_c,rpm)` chamado como
   `(rpm,p,t)` deu "rpm real 25/45/50" (a temperatura virou rotação) e todo o resultado virou lixo.
   Sintoma típico: números que batem exatamente com outro parâmetro.
3. **Reusar o mesmo motor para trocar pressão/regime deixa a queima instável** — repetibilidade
   medida 170%. Cada caso tem de rodar em página/motor novo.
4. **`es_air_scfm` NÃO serve de prova de ar admitido**: caiu com o boost (169 → 143 SCFM a 3200 rpm)
   enquanto a densidade do plenum subia 67%. É vazão na borboleta, não ar no cilindro.
5. **`es_torque_nm` em modo servo (hold) dá ±47 Nm de ruído** e às vezes negativo: não calibrar
   curva de torque com ele. Protocolo correto (T5): freio fixo + bissecção do Nm que segura o giro.
6. O motor precisa de `es_starter(1)` por ~1,2 s no boot; sem isso ele não pega e tudo mede zero.
