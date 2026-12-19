# 07 — DIRETRIZ PERMANENTE: PESQUISA E EVOLUÇÃO TÉCNICA (as 50 frentes)

Origem: diretriz que o dono trouxe (conversa externa, 16/11) e adotou como **regra permanente** do
projeto. Vale para toda a frota. **Áudio fica fora deste documento por ordem dele**: o som do jogo
vem do evento da física real do motor (engine_sim), não de escolha estética.

## Regras obrigatórias (valem para todo cargo, em todo item)

1. Não se limitar às tecnologias que já conhecemos: pesquisar continuamente alternativas.
2. Para cada frente, responder: **como funciona · que problema resolve · limitações · alternativas ·
   qual é a melhor implementação para ESTE projeto · custo computacional · como medir**.
3. Procurar implementação real: repositório, demo técnica, paper, documentação oficial, benchmark.
4. **Não confundir demo visual com simulação física real.**
5. Não adotar tecnologia só porque é moderna: comparar custo-benefício e compatibilidade de navegador.
6. Investigar combinações entre técnicas (o ganho costuma estar na combinação).
7. Achou algo promissor? **Investigar as tecnologias relacionadas** — não parar na primeira resposta.
8. **Nunca inventar benchmark.** Separar medido, estimado e hipótese.
9. Preservar a arquitetura existente; trocar subsistema exige proposta técnica com impacto.
10. Manter este documento: conhecimento adquirido, técnicas **descartadas** e por quê, decisões e
    resultados de experimento.

**Proibido:** pesquisar o nome do item, gerar resumo raso e marcar como concluído.

---

## Fase 1 — Fundação técnica (prioridade máxima)

### A. Física e engenharia automotiva (frentes 11–20)

| # | frente | o que investigar | dono | estado |
|---|---|---|---|---|
| 11 | **Pacejka Magic Formula** | modelo de força longitudinal/lateral por slip, carga e ângulo; 10–20 coeficientes por força; versões simplificadas | motor | **pesquisado — ver §Achados** |
| 12 | Combined slip (círculo/elipse de atrito) | como força longitudinal e lateral dividem o mesmo pneu | motor | a fazer |
| 13 | **Load transfer** | transferência longitudinal, altura do CG, entre-eixos, distribuição de massa | motor | **pesquisado (r3 01/12): load sensitivity custa +0,097 s (Corvette) / +0,092 s (Ferrari) / 0,000 s (EJ25), medido; 6 linhas; entra junto com a 28** |
| 14 | Multibody dynamics | componentes conectados (chassi, braços, molas, amortecedores) em tempo real | motor | pesquisado (r4 15/12): arfagem 2ª ordem, 2 sítios — ΔET 0,000 EJ25/Corsa, ±0,12 Corvette, +0,81…+0,91 Ferrari (degrau do slip, `fisica.js:248-263`); +0,41 µs/passo; **não entra pela física** |
| 15 | Suspension kinematics | multilink, double wishbone, eixo rígido; camber gain, anti-squat | motor | pesquisado (r4 15/12): cinemática não muda o total da transferência; h_cg é o botão (−0,073 s Corvette em 14 cm); p 0/0,5/1 = 0,000 Corsa / +0,82 Ferrari; **sem solver, só h_cg como setup** |
| 16 | Tire deformation | raio dinâmico, flanco, rigidez radial, área de contato | motor | a fazer |
| 17 | **Drivetrain** | motor→embreagem→caixa→diferencial→semi-eixo→roda, inércias e perdas | motor | **pesquisado (r4 15/12): o jogo ignora I_motor/I_roda da ficha (`fisica.js:109-110`); aplicar a ficha = +0,081 / −0,017 / −0,170 / −0,364 s; fator de massa 1,13–1,68 na 1ª; rendimento ~0,05 s por 1%; bancada v3 × jogo difere até 1,001 s** — ver §Achados |
| 18 | Diferenciais | aberto, LSD, Torsen, spool; divisão de torque na arrancada | motor | a fazer |
| 19 | Aerodinâmica | Cd, área frontal, arrasto, downforce, densidade do ar | motor | **feito** (Cd/área por carro) |
| 20 | **Integração numérica** | Euler semi-implícito, RK4, integradores para sistema rígido | motor | a fazer |

### B. Motor e dinâmica da arrancada (21–30)

| # | frente | dono | estado |
|---|---|---|---|
| 21 | Curva de torque (rpm, carga, eficiência volumétrica, pressão de admissão) | motor | **feito** (curvas por motor) |
| 22 | Termodinâmica da combustão (Otto/Diesel, pressão no cilindro, avanço) | motor | a fazer (o engine_sim já modela parte) |
| 23 | Inércia rotacional (virabrequim, volante, pistões) | motor | parcial (`I_motor`) |
| 24 | Turbo (compressor/turbine maps, boost, lag) | motor | a fazer |
| 25 | Supercharger (relação, consumo de potência) | motor | a fazer |
| 26 | Embreagem (torque progressivo, capacidade, temperatura, slip) | motor | **feito** (`Tcap_max`) |
| 27 | Câmbio (manual/sequencial/auto, tempo de engate, corte de torque) | motor | **feito** |
| 28 | Launch control / traction control | motor | **pesquisado (r3 01/12): TC por saturação de torque −1,049 s (Corvette) / −0,701 s (Ferrari) / −0,341 s (EJ25), slipMax 0,83 → 0,12, 60 ft travado; 3 linhas; PI no pedal é pior** |
| 29 | Aquecimento e térmica do pneu (janela de temperatura → aderência) | motor | **feito no build** (`pneuJanela` + `fatorJanela` + `termicaEixos`); falta **medir** a janela (ΔET frio × quente) |
| 30 | Engenharia de arrancada (60 ft, 330 ft, 1/8, 1/4, trap speed, burnout, staging) | testador + caixa | **60 ft e ET feitos; falta foul/staging** |

### C. Arquitetura e desempenho (37–40)

| # | frente | dono | estado |
|---|---|---|---|
| 37 | WebAssembly para física (Rust/C++, SIMD, memória linear) | caixa | a fazer |
| 38 | Multithreading / Web Workers / SharedArrayBuffer | caixa | parcial (`motor_worker`) |
| 39 | **Fixed timestep e interpolação** | motor | **por fazer — defeito medido (12 s reais = 13 m)** |
| 40 | **Profiling e orçamento CPU/GPU** | caixa + QA | **pesquisado (r3 01/12): 95 calls / 224.185 tris / 0,086 ms de CPU de jogo por quadro, medidos; teto publicado; falta timer de GPU (`EXT_disjoint_timer_query_webgl2`) e 1 medição em aparelho real** |

---

## Fase 2 — Qualidade gráfica

### D. Renderização (1–10) — dono: Diretor de Arte + Interface

1. **PBR** (metallic/roughness, Fresnel, microfacet; pintura automotiva, borracha, vidro, carbono) — a fazer
2. **HDR + tone mapping** (exposição, bloom seletivo) — a fazer
3. **IBL / HDRI** (iluminar e refletir sem simular cada luz) — a fazer
4. **SSR** (reflexo de tela; artefatos e alternativas híbridas) — a fazer
5. **GI em tempo real** (DDGI/SSGI/probes; custo no navegador) — avaliar, provavelmente não
6. **Shadow mapping avançado** (cascaded, PCF/PCSS, contact shadow, acne) — a fazer
7. **SSAO/GTAO** (contato pneu-pista, carroceria) — a fazer
8. **TAA e alternativas** (SMAA/FXAA/MSAA; artefato em objeto rápido) — a fazer
9. **Motion blur por velocidade** (preservar carro e HUD nítidos) — a fazer
10. **Shader próprio** (GLSL/WGSL, procedural, sem multiplicar material/draw call) — **feito na plateia**

### E. Otimização gráfica (31–35)

| # | frente | dono | estado |
|---|---|---|---|
| 31 | **GPU instancing / batching** | palco | **feito na prova** (476 pessoas, 1 call) |
| 32 | LOD / HLOD / impostor | palco | a fazer |
| 33 | Frustum + occlusion culling | palco | a fazer |
| 34 | Texture streaming/compressão (KTX2, atlas, mipmap) | palco | a fazer |
| 35 | Geometry compression (Draco/Meshopt) | caixa | a fazer |

---

## Fase 3 — Mundo e experiência

### F. Pistas, cenários, personagens, câmeras (41–47)

| # | frente | dono | estado |
|---|---|---|---|
| 41 | **Pista procedural** (spline, segmento modular, inclinação, largura) | palco | a fazer (pista hoje é fixa) |
| 42 | **Decals e detalhe de superfície** (marca de pneu, borracha, óleo, linha de largada) | palco | parcial (asfalto tileável feito) |
| 43 | Cenário procedural (distribuição, densidade, arquibancada) | palco | a fazer |
| 44 | **Animação esquelética otimizada** (GPU skinning, bone instancing, blend) | palco | **parcial: plateia é procedural, não esquelética** |
| 45 | IK (mãos/pés em volante, ferramenta, porta) | palco | a fazer |
| 46 | **Animação procedural do carro** (suspensão, roda, deformação, roll) | motor + palco | a fazer |
| 47 | **Câmeras dinâmicas** (largada, lateral, perseguição, replay por velocidade) | lente | **feito enquadramento; falta dinâmica** |

### G. Veículos, interface, telemetria (48–50)

| # | frente | dono | estado |
|---|---|---|---|
| 48 | **Config de veículo data-driven** | caixa | **feito** (um carro = um arquivo) |
| 49 | **UI modular + HUD** (DOM/WebGL, telas de garagem, oficina, dinamômetro, preparação, loja, ranking, resultado) | painel | **em andamento (hub definido)** |
| 50 | **Replay, telemetria, ghost** (gravar estado, reproduzir determinístico, gráfico de RPM/vel/torque/slip) | caixa | a fazer |

---

## Fase 4 — Refinamento
Comparação com dados reais · teste de stress · otimização de gargalo · compatibilidade entre
navegadores e GPUs. (Depois das fases 1–3, não antes.)

---

## Achados da primeira rodada (pesquisa real, 16/11)

### A1. Nosso modelo de pneu × Pacejka (frente 11) — **dois furos medidos**

Nosso `fisica.js:muPneu(slip)` é um trapézio: sobe de 0 a 0,03, platô em `mu` até 0,12, e cai até
`mu_liso` em 0,62. Pacejka ("Magic Formula") é `F = D·sin(C·atan(B·s − E·(B·s − atan(B·s))))` com
**10 a 20 coeficientes por força** (longitudinal, lateral, auto-alinhamento), ajustados a dados de
pneu reais — é o que simulação profissional e jogo de corrida sério usam, e é **barato de calcular**.

- **Furo 1 — não temos *load sensitivity*.** A força sobe linear com a carga (`Fz` em
  `carregaPneu`), mas pneu real **perde coeficiente de atrito conforme a carga cresce**. Na largada
  transferimos peso para o eixo motriz (o `dz` de `massa·ax·h_cg/entre_eixos`, 1,26× no comentário
  do arquivo) e depois aplicamos `mu` constante — ou seja, **superestimamos a aderência exatamente no
  instante que decide a corrida.**
- **Furo 2 — Pacejka diverge em baixa velocidade** (termo de velocidade no denominador), e a largada
  é v = 0. Fonte: Wikipedia/Pacejka. Consequência prática: **não copiar Pacejka puro para o
  lançamento** — usar o trapézio atual em v baixa e migrar para Pacejka acima de ~3 m/s, ou usar
  *brush tire model* (derivável analiticamente, mais estável em baixa).
- **Custo:** Pacejka é `sin/atan` por roda por passo — trivial comparado ao resto do quadro.
- **Medida para decidir:** ET e 60 ft com (a) trapézio atual, (b) trapézio + load sensitivity,
  (c) Pacejka acima de 3 m/s. Três números, mesma pista, mesma semente.

### A2. Fixed timestep (frente 39) — norma da indústria desde 2004
Simulação em passo fixo + acumulador + interpolação entre estados. Sem isso a física **difere 10–30%
entre 30 e 60 fps** e o replay não reproduz. É o defeito que medimos hoje: **12 s reais = 13 m**
andados. Fonte: Gaffer on Games, "Fix Your Timestep!".

### A3. Referências para puxar o fio (as 8 que o dono trouxe)
1. *Systematic Mapping of Real-Time Multibody Vehicle Simulation* (revisão de 109 publicações)
2. **Skidpad** — física veicular determinística para web, núcleo em Rust/WASM (`@skidpad/replay` no npm)
3. *Nocturne Driving Simulator* — suspensão independente, pneu, diferencial, embreagem, transmissão
4. Pacejka, *Magic Formula Tyre Model* (referência científica de pneu)
5. *Three.js Game Optimization* (técnicas medidas no navegador)
6. *Survey of Real-Time Global Illumination* (panorama de GI)
7. MDN — **WebGPU** (API de nova geração no navegador)
8. Gaffer on Games — *Fix Your Timestep!*

---

# Rodada 2 — 24/11/2026 (3 frentes: 12 combined slip · 18 diferenciais · 20 integração numérica)

Método desta rodada: **toda medição foi feita na física do build no ar** (`/var/www/bancada/fisica.js`),
não numa cópia. A bancada (`conhecimento/bench/`) carrega o arquivo real e aplica **dois** remendos de
texto, cada um casando uma linha única (se o `sed` não casar, ela aborta — regra 3 da ESTEIRA):

1. `PASSO_FIXO` vira parâmetro (frente 20);
2. `var Fgrip = muPneu(s.slip) * fJan * Fz;` vira chamada de gancho (frente 18).

Reproduzir: `node bench/s20.js` (integração), `node bench/s18.js` (diferencial),
`node bench/s12.js` (custo/combined slip), `node bench/s20b.js` (fps × atraso de input).
Marcação: **[MEDIDO]** rodou nesta máquina, saída no terminal · **[FONTE]** está no documento citado
· **[ESTIMADO]** conta fechada a partir de medida · **[HIPÓTESE]** não testado.

---

## B1. Frente 12 — Combined slip (círculo/elipse de atrito)

### Como funciona

Pneu só sabe fazer **uma** força resultante; longitudinal e lateral **dividem o mesmo teto**. Duas
famílias de implementação, ambas partindo das curvas de slip puro:

- **Funções de peso (PAC2002 / MF)** — o caminho da indústria:
  `Fx(κ,α) = Gxα(κ,α) · Fx0(κ)` e `Fy(κ,α) = Gyκ(κ,α) · Fy0(α)`. O `G` é um cosseno de arco-tangente
  normalizado, que vale 1 no slip puro e cai conforme o *outro* slip cresce
  (LiU/KTH, *Autonomous Vehicle Maneuvering at the Limit of Friction*, eq. 2.54).
- **Elipse/círculo de atrito** — a versão barata e suficiente para jogo:
  `(Fx / μx·Fz)² + (Fy / μy·Fz)² ≤ 1`, e quando satura
  `Fy = μy·Fz·√(1 − (Fx/μx·Fz)²)` (mesma tese, eq. 2.55–2.57). Com `μx = μy` vira círculo; com
  `μx ≠ μy` vira elipse.

**A elipse não é círculo na vida real.** Em dado de esteira plana da Calspan (Fz = 2.500 N, pneu de
passeio) o coeficiente de aderência medido é `μ_AD,x = 2,3` no longitudinal contra `μ_AD,y = 1,4` no
lateral — razão **1,64:1** (paper *On the development of a friction-integrated brush tyre model for
combined slip conditions*, Tabela 2). Usar círculo (razão 1:1) superestima a força longitudinal em
curva; a elipse com razão medida é o mínimo honesto.

### Que problema resolve NESTE jogo

**Hoje: nenhum no 402 m — e isto é medido, não opinião.** `fisica.js` (27.450 bytes) tem
**0 ocorrências** de `Fy`, `alpha`, `slipAngle` e `esterc` [MEDIDO, `bench/s12.js`]. A física é 1-D
longitudinal: não existe força lateral para dividir o teto com a longitudinal, então a elipse
multiplica a força por `G = 1` e o ET não muda em nada.

O problema aparece **no dia em que a direção entrar** (modo livre, correção de trajetória, pista
molhada com yaw). Sem a elipse, virar o volante com o acelerador cravado sai **de graça**: o carro
entrega 100% da tração longitudinal **e** a força lateral que a direção pedir — um carro que faz curva
sem pagar aderência. É exatamente o tipo de furo que o dono cobra ("demo visual ≠ simulação").

### Limitações e alternativas

| técnica | custo/avaliação | o que ganha | por que não agora |
|---|---|---|---|
| Elipse (este item) | 57,85 ns [MEDIDO] | fecha o teto de força com 6 operações | precisa de `Fy` para existir |
| Funções de peso PAC2002 | ~idem (2 cossenos + 2 atan) | comportamento correto em slip combinado alto | exige coeficientes medidos de pneu que não temos |
| Brush model (Svendenius/Gäfvert, Lund) | mais caro (integra a área de contato) | prevê o combined slip **sem dado de combined slip** | profundidade que não paga no navegador |
| LuGre (dinâmico) | caro + estado por pneu | histerese, baixa velocidade | overkill para arrancada |

Limitação conhecida da família Pacejka: **diverge em v → 0** (termo de velocidade no denominador).
A largada é v = 0. Ou seja: a elipse pode entrar, o Pacejka puro não — o trapézio atual continua sendo
o certo abaixo de ~3 m/s (mesmo achado da frente 11, §A1).

### Melhor implementação para ESTE projeto

Elipse como **multiplicador** do trapézio que já existe (não trocar o modelo de pneu):

```js
// dentro de carregaPneu, depois de Fgrip = muPneu(slip) * fJan * Fz;
// Fy vem da direção (hoje 0). ky = mu_lat / mu_long (medido ~0,61 = 1,4/2,3).
function limitaPorLateral(Fgrip, Fy, Fz, muLat) {
  var tetoLat = muLat * Fz;
  var q = Math.min(1, Math.abs(Fy) / Math.max(1, tetoLat));
  return Fgrip * Math.sqrt(1 - q * q);   // 1 raiz, 1 min, 1 divisão
}
```

Estado novo por passo: `s.Fy` (hoje constante 0). Quando a direção entrar, `s.Fy` sai do modelo
lateral e a elipse já está no lugar — nenhum retrabalho.

### Custo computacional

[MEDIDO, Node 22, 5×10⁶ avaliações isoladas, JIT quente]

| avaliação | ns | × 7.500 passos (15 s @2 ms) |
|---|---|---|
| trapézio atual | 9,49 | 0,071 ms/corrida |
| Pacejka (1 força) | 16,11 | 0,121 ms/corrida |
| combinada (2 MF + pesos + elipse) | 57,85 | 0,434 ms/corrida |

0,434 ms é **17% do custo total da física** (2,6 ms por corrida de 15 s) e **0,003%** do orçamento de
um quadro de 16 ms. Custo irrelevante; o que falta é o `Fy`, não a CPU.

### Como medir

Quando a direção existir, o número é: **mesmo carro, mesma pista, dois pilotos automatizados** —
(a) acelerador cravado em reta, (b) acelerador cravado com 2° de correção a cada 0,5 s. Delta de
ET e de velocidade na meta. Antes da direção, a medida é a de hoje: **contagem de `Fy` no código
(0)** e o custo por avaliação acima.

### Veredito

Entra **junto com a frente 47/41** (câmera dinâmica e pista com curva), não antes. Se alguém for
implementar direção sem a elipse, é regressão de física — o portão deve reprovar.

**Fontes**
- LiU/KTH, *Autonomous Vehicle Maneuvering at the Limit of Friction*, §2.3.5 — <https://liu.diva-portal.org/smash/get/diva2:1478641/FULLTEXT01.pdf> [FONTE]
- *On the development of a friction-integrated brush tyre model for combined slip conditions* (dado Calspan, Tabela 2) — [FONTE]
- Svendenius & Gäfvert, *A Semi-Empirical Tire-Model…*, Lund — <https://lup.lub.lu.se/search/files/4579006/8627765.pdf> [FONTE]
- Pacejka & Besselink, *Tire and Vehicle Dynamics*, 3ª ed., 2012 (referência do bloco Simscape) — <https://www.mathworks.com/help/sm/ref/magicformulatireforceandtorque.html> [FONTE]
- Racer.nl, *Pacejka's Magic Formula* (combined slip é o ponto onde implementações de jogo erram) — <http://www.racer.nl/reference/pacejka.htm> [FONTE]

---

## B2. Frente 18 — Diferenciais (aberto, LSD, spool) na arrancada

### Como funciona

Três regras, todas de cinemática/torque puros:

1. **Cinemática do diferencial**: `ω_carrier = (ω_L + ω_R) / 2`. Um lado acelera exatamente o que o
   outro freia.
2. **Aberto**: o par de satélites em equilíbrio reparte o torque **igual** — `T_L = T_R = T_c/2`,
   independente da diferença de velocidade. Consequência dura: o eixo entrega no máximo
   **duas vezes a aderência da roda com menos grip** (CARmag; Craig Taylor, *Differentials and Chassis
   Setup*; HowStuffWorks).
3. **LSD / Torsen**: `T_alta = TBR · T_baixa`. Torque Bias Ratio medido de fábrica: **T-2 = 2:1 a 2,5:1**,
   **T-2R = 3:1 a 4:1**, **T-1 = 2,8:1 a 4:1** (FAQ oficial da Torsen). Spool/soldado = TBR infinito.

O que a arrancada acrescenta: **o torque reage na bitola**. Um par de forças verticais nas duas rodas
equilibra o torque `T` no eixo, logo `ΔFz_lado = T / bitola` (derivação nossa, momento puro: `F·bitola = T`
— não é benchmark). Com `T = F·r_roda`, um eixo que entrega 12 kN num pneu de 0,34 m gera
`12.000·0,34 / 1,578 = 2.586 N` de transferência lateral **só por reação de torque**, num eixo traseiro
que tem ~5.000 N por roda. É o "one-wheel peel" clássico: a roda interna alivia e o diferencial aberto
manda o mesmo torque para ela.

### Que problema resolve NESTE jogo

**Medido: hoje o jogo é 100% spool — para todos os carros, sem dizer.** `carregaPneu` aplica
`Fz = massa·g·dist_peso + transferência` (o eixo inteiro) num **único** pneu (`s.wRoda`). Isso equivale
a TBR infinito: as duas rodas sempre com a mesma velocidade e a soma das aderências disponível. A
prova de equivalência: rodar o modelo com `TBR = 1e9` reproduz os números atuais **até a terceira
casa (Δ = 0,000 s)** em todos os carros [MEDIDO].

Consequência de produto: um Corsa 1.6 de rua (diferencial aberto) e um Corvette com LSD estão
modelados igual — e o Corsa está otimista. Arrancada é justamente onde isso aparece.

### Medição (nossa física, 402 m, semente única, câmbio automático)

`share` = fração da reação de torque que chega às rodas (1 = eixo rígido sem braço de reação; valores
menores = braço de reação/anti-squat levando parte ao chassi). [MEDIDO, `bench/s18.js`]

| carro | modelo | share | ET (s) | Δ ET | 60 ft (s) | Δ 60 ft |
|---|---|---|---|---|---|---|
| Corvette (bitola 1,578 m) | atual (= spool) | — | 14,818 | — | 3,153 | — |
| | aberto (TBR 1) | 1,0 | 15,126 | **+0,308** | 3,417 | **+0,264** |
| | aberto (TBR 1) | 0,5 | 14,998 | +0,180 | 3,309 | +0,157 |
| | aberto (TBR 1) | 0,0 | 14,818 | 0,000 | 3,153 | 0,000 |
| | TBR 2,5 · TBR 4 · spool | 1,0 / 0,5 / 0 | 14,818 | **0,000** | 3,153 | 0,000 |
| EJ25 turbo | atual (= spool) | — | 15,970 | — | 3,730 | — |
| | aberto (TBR 1) | 1,0 | 17,043 | **+1,073** | 3,837 | +0,107 |
| | aberto (TBR 1) | 0,5 | 16,683 | +0,713 | 3,766 | +0,036 |
| Corsa 1.6 | atual (= spool) | — | 20,687 | — | 3,731 | — |
| | aberto (TBR 1) | 1,0 | 20,688 | +0,001 | 3,732 | +0,001 |

Três leituras que decidem o desenho:

1. **Aberto custa de 0,18 s a 0,31 s de ET no Corvette e até 1,07 s no turbo** — mas só quando o carro
   realmente patina (o Corsa, que não chega no limite de aderência, não perde nada). O custo **cresce
   com o torque**: capacidade do eixo aberto = `Fz − T/bitola`, então mais torque → menos capacidade →
   mais patinagem. Retroalimentação, e ela é real.
2. **Qualquer LSD ≥ 2,5:1 é indistinguível do spool na reta (Δ = 0,000 s).** O eixo nunca precisa de
   mais de 2,5:1 para manter os dois pneus no limite de grip, porque a transferência lateral máxima
   (~2.600 N) fica abaixo de `Fz_roda·(1 − 1/2,5)`.
3. Portanto o catálogo de peças tem **dois degraus úteis**, não quatro: **aberto** e **LSD/spool**. Vender
   "Torsen T-2 vs T-2R" como item diferente seria enganar o jogador — os números não sustentam.

### Limitações do modelo e alternativas

- O modelo medido é **quase-estático no eixo**: assume a roda fraca exatamente no limite, sem inércia
  própria por roda e **sem wheel hop**. Comparar com multibody (frente 14) exigiria 2 massas rotacionais
  e um pneu por lado.
- **`share` não é medido no jogo** — o carro não declara bitola nem geometria de suspensão. Enquanto
  isso, o valor tem de vir da ficha (IRS ≈ 0,2–0,5; eixo rígido com 4-link ≈ 0,7–1,0). Marcar como
  [HIPÓTESE] até a ficha carregar `bitola`.
- Falta a **load sensitivity** (furo 1 da frente 11): mesmo com spool, dividir a carga do par
  desigualmente reduz o grip total — Carroll Smith, *Tune to Win*: "any transfer of load from one tire
  of a pair to the other reduces the total tractive capacity of the pair". Ou seja, o modelo atual
  também é otimista **independente** do diferencial. [ESTIMADO] com `μ(Fz)` caindo ~0,002/100 N:
  o par perde 1–2% de grip a `ΔFz ≈ 2.600 N` — pequeno contra os 24% do diferencial aberto.

### Melhor implementação para ESTE projeto

Um eixo, dois contatos, 12 linhas dentro de `carregaPneu` (nada de subsistema novo):

```js
// TBR: Infinity (spool) | 2.5 (LSD) | 1 (aberto) — vem da peça, não do código
var T   = Math.abs(Fdem) * c.roda;            // torque no eixo
var dF  = (c.diffShare || 0.5) * T / (c.bitola || 1.55);
var fA  = Math.max(0, Fz / 2 + dF / 2);       // roda carregada
var fB  = Math.max(0, Fz / 2 - dF / 2);       // roda aliviada
var FgripEixo = muPneu(s.slip) * fJan * (fB + Math.min(fB * c.tbr, fA));
```

- `c.tbr = Infinity` devolve **exatamente** o comportamento de hoje (compatibilidade provada: Δ 0,000 s).
- `c.bitola` já existe nas fichas visuais (`ambientes.js:2277` — Z06: 1,578 m traseira), falta só
  subir para a ficha de física.
- Ganho de produto imediato: o item "diferencial" na preparação passa a valer **0,18–0,31 s** de ET, com
  número na tela.

### Custo computacional

[MEDIDO] 2 divisões, 2 `max`, 1 `min`, 4 somas por passo — abaixo do ruído de medição (o custo total da
física a 2 ms é 0,17 ms por segundo simulado; a rodada com o gancho de diferencial não mudou o tempo
além de ±0,01 ms/corrida).

### Como medir

`node bench/s18.js` — já roda o jogo real com os quatro TBR e os três `share`, e imprime ΔET e Δ60 ft.
Portão de aceite: **aberto − spool ≥ 0,15 s de ET** nos carros que patinam (Corvette/EJ25) e **0,000 s**
no carro que não patina (Corsa). Se o aberto não perder tempo, o modelo está errado.

**Fontes**
- Torsen, FAQ oficial (TBR T-2 2:1–2,5:1; T-2R 3:1–4:1; T-1 2,8:1–4:1) — <https://torsen.com/faq/> [FONTE]
- CARmag, *Automotive differential* ("maximum torque limited by the minimum traction at either wheel ×2") — <https://www.carmag.co.za/technical/technical/automotive-differential-why-is-it-important/> [FONTE]
- Craig Taylor, *Differentials and chassis setup* (aberto limita ao pneu de menor grip; "springs put the power down") — <https://sy-gearboxes.com/wp-content/uploads/2024/11/understanding_differentials.pdf> [FONTE]
- Carroll Smith, *Tune to Win*, cap. "Weight, mass, load and load transfer" (transferir carga dentro do par reduz a capacidade do par) — <https://gershon.ucoz.com/Carroll_Smith_Tune_to_win.pdf> [FONTE]
- HowStuffWorks, *Differentials and Traction* — <https://auto.howstuffworks.com/differential3.htm> [FONTE]

---

## B3. Frente 20 — Integração numérica (o passo de 2 ms é suficiente?)

### Como funciona

Quatro escolhas, e só uma importa para nós:

| integrador | estabilidade | custo | uso |
|---|---|---|---|
| Euler explícito | **explode** (sempre, sem amortecimento) | 1× | nunca |
| **Euler semi-implícito** (usar `v` novo no `x`) | condicional; estável na prática | 1× | **padrão de motor de física** |
| Euler implícito | incondicional, mas amortece ("numerical damping") | resolve sistema por passo | rígido de verdade |
| RK4 | mais exato, 4 avaliações de força | 4× | quando a força é suave e o passo é grande |

Regra de bolso de Erin Catto (Box2D, GDC 2011/2015): **pelo menos 4 passos por período de oscilação**;
abaixo disso o semi-implícito também estoura. E o alerta que importa aqui: "any simulation with rigid
body collisions is already wildly inaccurate — what matters more is stability and performance".

O `fisica.js` **já é semi-implícito** (`s.v += ax*dt` antes de `s.x += s.v*dt`) com acumulador e passo
fixo de 2 ms, teto de 500 passos e descarte de dívida — o defeito de 16/11 ("12 s reais = 13 m") está
fechado nesse ponto. O que nunca foi medido é **qual passo basta**.

### Medição — o passo de 2 ms está convergido?

Referência = passo de **0,05 ms (20 kHz)**, quadro de 60 fps. [MEDIDO, `bench/s20.js`]

| passo | Corvette ET | EJ25 ET | EJ25 60 ft | Corsa ET |
|---|---|---|---|---|
| 0,05 ms (ref.) | 14,815 | 15,976 | 3,723 | 20,714 |
| 0,5 ms | 14,834 | 15,975 | 3,723 | 20,712 |
| 1 ms | 14,810 | 15,971 | 3,721 | 20,696 |
| **2 ms (hoje)** | **14,818** | **15,970** | **3,730** | **20,687** |
| 4 ms | 14,807 | 15,953 | 3,720 | 20,754 |
| 8 ms | 14,770 | **16,255** | **4,006** | 20,656 |
| 16 ms | 14,720 | **15,662** | **3,567** | 20,497 |

- **A 2 ms o erro contra a referência de 20 kHz é ≤ 0,027 s (0,13%)**. Convergido. Não há ganho em baixar
  o passo.
- **A 8 ms o EJ25 quebra: +0,279 s de ET e +0,283 s de 60 ft (7,6%)**; a 16 ms ele "melhora" −0,314 s.
  Não-monotônico = **ruído de discretização**, não tendência. O modo rígido é a embreagem escorregando
  (o próprio código já documenta o *chattering* travando/escorregando a cada passo, medido em 16/11) —
  não é ressonância de massa-mola: a 0,5 ms a largada inteira tem 2 picos de slip (envelope de 0,8 a
  7,8 Hz). Ou seja: **o teto do passo vem do acoplamento motor–embreagem–pneu, não da massa do carro.**
- Consequência de arquitetura: **qualquer elemento rígido novo** (mola de suspensão, rigidez radial de
  pneu, frente 15/16) entra com o portão de Catto — `passo ≤ 1/(4·f)`. Uma mola de pneu radial de
  ~4 Hz passa folgado em 2 ms; um contato rígido de 100 Hz já não passa.

### O que ainda está aberto: o ET depende do fps

Passo fixo, mesma física, mudando só o quadro. [MEDIDO, `bench/s20.js` e `s20b.js`]

| carro | 3,4 fps | 30 fps | 60 fps | 144 fps | 240 fps |
|---|---|---|---|---|---|
| Corvette ET | 15,032 | 14,843 | 14,818 | 14,791 | 14,791 |
| Corsa ET | 20,907 | 20,696 | 20,687 | 20,675 | 20,673 |

De **30 a 240 fps a variação é ≤ 0,04 s**. A 3,4 fps o Corvette perde **+0,21 s** e o Corsa **+0,22 s**
— e a causa **não é o integrador**: com o pedal aplicado desde t = 0 (tirando o atraso do input do
teste) o Corvette ainda varia +0,24 s, mas o **Corsa piora para 22,11 s (+1,47 s)** com as 5 marchas.
O culpado é a **decisão de troca de marcha tomada por quadro** (`jogo.js:1470-1475`, `marchaAlvo` uma
vez por quadro): a 3,4 fps a troca chega até 0,29 s atrasada e o motor fica no corte nesse intervalo —
uma vez por marcha.

Duas pendências que caem no colo do dono do motor, com número:
1. **Decidir a troca dentro do passo fixo** (ou aplicar o pedido no passo em que o rpm cruzou o ponto),
   não no laço de quadro. Medida de aceite: **ET a 3,4 fps − ET a 240 fps ≤ 0,05 s** nos três carros.
2. **Interpolação de render** (a segunda metade da frente 39, ainda ausente): o `acumulado` guarda o
   resto, mas o render lê `fis.s.x` direto, sem `alpha`. É tremor visual, não ET.

### Custo computacional

[MEDIDO, ms de CPU por segundo de simulação, JIT quente, 1 carro]

| passo | ms/sim | quadro de 16 ms |
|---|---|---|
| 0,5 ms | 0,60 | 0,010 ms |
| 1 ms | 0,31 | 0,005 ms |
| **2 ms** | **0,17** | **0,003 ms** |
| 4 ms | 0,11 | 0,002 ms |

A física custa **0,003 ms por quadro** — 0,02% do orçamento. Não há razão de performance para passo
grande; há razão de **precisão** para não ir abaixo de 2 ms sem necessidade (1 ms custa 2× e não muda
nenhum ET em 0,027 s).

### Melhor implementação para ESTE projeto

- **Manter 2 ms**, declarado como constante única e **com teste de convergência no CI**: o ET a 2 ms
  tem de ficar dentro de 0,05 s do ET a 0,05 ms nos 10 carros. Se um dia falhar, o passo é que está
  errado.
- Não migrar para RK4: 4× o custo para corrigir um erro que já é 0,13%, num sistema cujo evento
  dominante (embreagem) é descontínuo — RK4 não ajuda em descontinuidade.
- O ganho real desta frente **não é ET, é reprodutibilidade de ranking**: com a troca decidida por
  quadro, o mesmo jogador no mesmo celular pode fazer 0,2 s diferente conforme o fps. E o ranking é
  validado por re-simulação — logo a re-simulação tem de rodar com o mesmo decisor de marcha, senão
  o número do jogador não reproduz.

### Como medir

`node bench/s20.js` (passo × fps × custo) e `node bench/s20b.js` (separa atraso de input de
integração). O número de aceite é um só: **|ET(2 ms) − ET(0,05 ms)| ≤ 0,05 s** por carro, e
**|ET(3,4 fps) − ET(240 fps)| ≤ 0,05 s** depois de mover a troca para dentro do passo.

**Fontes**
- Erin Catto, *Numerical Methods*, GDC 2015 (semi-implícito é a primeira escolha; 4 passos por período; RK4 não compensa em corpo rígido) — <https://box2d.org/files/ErinCatto_NumericalMethods_GDC2015.pdf> [FONTE]
- Erin Catto, *Soft Constraints*, GDC 2011 ("stay far, far away from explicit Euler"; Euler implícito amortece) — <https://box2d.org/files/ErinCatto_SoftConstraints_GDC2011.pdf> [FONTE]
- Erin Catto, *Iterative Dynamics*, GDC 2005 (semi-implícito = symplectic Euler; passo fixo é o que dá repetibilidade) — <https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf> [FONTE]
- Glenn Fiedler, *Fix Your Timestep!* (acumulador + interpolação; "the behavior depends on the delta time you pass in") — <https://gafferongames.com/post/fix_your_timestep/> [FONTE]

---

## Resumo da rodada 2 (para a fila)

| frente | número que decide | veredito |
|---|---|---|
| 12 combined slip | 0 N de força lateral no código; +0,363 ms por corrida se entrar | **espera a direção**; entra junto com 41/47 |
| 18 diferenciais | aberto × spool = **+0,31 s (Corvette)** / **+1,07 s (EJ25)**; LSD ≥2,5 = spool | **entra agora** — 12 linhas, vira item de peça com número |
| 20 integração | 2 ms = 0,027 s da referência; 8 ms = +0,28 s; troca por quadro = +0,21 s a 3,4 fps | **2 ms fica**; mover a decisão de marcha para dentro do passo |

Técnicas **descartadas** nesta rodada (regra 10): RK4 para o laço (4× custo, 0,13% de erro, sistema com
descontinuidade), LuGre dinâmico (estado por pneu sem ganho em reta), círculo de atrito com `μx = μy`
(elipse medida é 1,64:1 — círculo superestima tração em curva), e "Torsen T-2 vs T-2R" como itens
separados de catálogo (Δ 0,000 s na reta).

---

## Como isto roda daqui pra frente

- **Semanal:** cron `Pesquisa técnica semanal — 3 frentes` traz 3 frentes com fonte real, custo e
  proposta de medição. Só entra na fila o que vier com número.
- **Por item da esteira:** cada entrega declara **qual frente** ela ataca e **qual medição** prova.
- **Descarte registrado:** técnica avaliada e recusada fica escrita aqui com o motivo (regra 10).

---

## Rodada 3 — 01/12/2026 · frentes **13** (load sensitivity), **28** (controle de tração/largada), **40** (orçamento de quadro)

Bancada usada nas três: `conhecimento/bench/lib-fis.js` (v3) — carrega `fisica.js` **do build no ar**
(`/var/www/bancada/fisica.js`), usa as **fichas reais por carro** (`/var/www/bancada/carros/<id>.js`:
massa, `dist_peso`, `h_cg`, `entre_eixos`, `roda`, `mu`, `slip_pico`), passo fixo **2 ms**, quadro **1/60 s**,
**402 m** e 60 ft = 18,288 m, tempo interpolado no cruzamento (não quantizado a 1/60). Scripts: `bench/s13.js`,
`bench/s13b.js`, `bench/s28.js`, `bench/s28b.js`, `bench/s40.py`.

Três números de referência do **código de hoje** (não da ficha de papel): Corvette 14,432 s / 60 ft 2,990 s;
Ferrari 13,545 s / 2,893 s; EJ25 14,902 s / 3,142 s.

---

## Frente 13 — Load sensitivity (a aderência cai quando a carga sobe)

### Como funciona

Pneu não é Coulomb. O que se mede é força horizontal crescendo **menos que proporcionalmente** à carga
vertical: `Fy ≈ k·Fz^c` com `c < 1`, ou, na forma de coeficiente, `μ(Fz) = μ₀·(Fz/F₀)^c`. Para duas cargas
que dobram (`Fz₂ = 2·Fz₁`), a força sobe ~76% e não 100% — ou seja, um pneu dividindo carga entre dois
pneus de um eixo gera **mais** força total que o mesmo pneu carregado de um lado só. É por isso que um eixo
que transfere peso perde aderência mesmo quando "tem peso".

Números publicados: Milliken & Milliken (*Race Car Vehicle Dynamics*, fig. 2.9, reproduzido na Wikipedia):
900 lbf → Fy/Fz **1,10**; 1.350 lbf → **1,08**; 1.800 lbf → **0,97** (dobrar a carga de 900 → 1.800 leva a
força de 990 para 1.746 → expoente **0,82**). Segel & Ervin, ajustados por modelo de lei de potência
(MDPI, *Appl. Sci.* 15(22):12269, 2025): pneu de **passeio: μ₀ = 0,880, c = 0,893**; pneu de **caminhão:
μ₀ = 0,749, c = 0,821**. A tabela de pneu de competição da OptimumG (1 kN → 2,00; 5 kN → 9,50) implica
expoente ~0,96 — pneu de corrida é **menos** sensível que pneu de rua, e o corte do nosso jogo é "rua/arrancada",
então `c ≈ 0,88–0,89` é a faixa certa.

### O problema que resolve NESTE jogo

`fisica.js:236` faz `Fgrip = muPneu(s.slip) * fJan * Fz` — proporcionalidade pura. A transferência
longitudinal já existe (`dz = massa·ax·h_cg/entre_eixos`, `fisica.js:232`), então hoje o modelo **dá
40% mais carga ao eixo motriz e cobra 40% mais força**, quando a literatura diz ~35%. Medi a razão
exata: Corvette, `Fz⁰ = 7.249 N` (de 13.940 N de peso), `dz = 2.921 N` com `ax = 12 m/s²` → **Fz/Fz⁰ = 1,403**.

Onde isso morde de verdade é onde o carro **está no limite de aderência** — e, medido, isso é a 1ª marcha
acima de 12 m/s (ver frente 28): o Corvette passa 0,70 s com slip > 0,15 e chega a **0,83**. Carro que não
gira (EJ25, preso no limitador de embreagem) não sente nada: **0,000 s**.

Medido (`bench/s13.js`, `s13b.js`):

| carro | base ET | k=0,95 | k=0,893 | k=0,82 | 60 ft (Δ) |
|---|---|---|---|---|---|
| Corvette | 14,432 | +0,044 | **+0,097** | +0,130 | +0,001 |
| Ferrari | 13,545 | +0,050 | **+0,092** | +0,135 | −0,002 |
| EJ25 | 14,902 | 0,000 | **0,000** | 0,000 | 0,000 |

Com aproximação linear em vez de potência (`s13b.js`): k=0,893 → +0,099 s (Corvette), +0,098 s (Ferrari);
k=0,82 → +0,149 s. Diferença entre `pow` e `lin` no ET: **0,002 s** (dentro do ruído) — a física é a mesma.

Dois números a mais, medidos: a **velocidade de armadilha** também cai (Corvette 185,9 → 185,1 km/h com
k = 0,893) — o efeito não é só de largada. E o **Corsa 1.6**, que gira com slip 1,00 (aderência saturada do
começo ao fim) e ainda assim só muda **+0,005 s**: é limitado por **potência**, não por aderência. A frente 13
não age onde não há demanda de força — é isso que explica o 0,000 s do EJ25 e o tamanho do número nos V8.

### Limitações e alternativas

- **Não é ganho, é correção**: entra como ET **pior** (+0,09 a +0,13 s). Quem olhar o cronômetro vai achar
  que regrediu. Só faz sentido entrar junto com 28 (que devolve 1 s).
- **Precisa de F₀ coerente**: se `F₀` for a carga **do pneu** e `Fz` for a do **eixo**, o expoente dobra de
  efeito. Neste código `Fz` é carga de eixo → normalizar em `F₀ = massa·g·dist_peso` (o que fiz).
- **Sem clamp, explode em carga baixa** (roda no ar, `Fz → 0`, `r^c → ∞` relativo). Clamp `μ ∈ [0,75; 1,10]·μ₀`.
- Alternativas: Pacejka completo (10–20 coeficientes, o motor já tem 8 pontos de curva — não escala);
  Dugoff (barato, mas para carga constante); LuGre (já descartado na rodada 2, estado por pneu sem ganho em reta).
- Combinação que importa: `muPneu(s.slip)` já modela a queda **por escorregamento**; a load sensitivity é a
  queda **por carga**. As duas se multiplicam.

### Melhor implementação para ESTE projeto

Seis linhas dentro de `carregaPneu`, sem `Math.pow` (ver custo), com `c` na ficha do carro (default 0,89):

```js
// fisica.js, dentro de carregaPneu(), antes de Fgrip
var Fz0 = c.massa * G * (c.awd ? 1.0 : c.dist_peso);          // carga de referência do eixo
var rCarga = Math.max(0.6, Math.min(1.6, Fz / Fz0));           // clamp: roda no ar / pico de frenagem
var fCarga = 1 + (c.loadSens === undefined ? -0.11 : (c.loadSens - 1)) * (rCarga - 1); // = (Fz/Fz0)^(c-1)
var Fgrip = muPneu(s.slip) * fJan * Fz * fCarga;
```

E **o mesmo fator no limitador de largada** (`Ttir`, `fisica.js:408`), senão o limitador pede torque que o
pneu não tem e o eixo entra em escorregamento que o próprio limitador não desfaz.

### Custo computacional

- **Medido** (micro-benchmark, V8/node 22, 1e6 chamadas, mínimo de 7): `Math.pow(x, 0.893)` = **93,0 ns/chamada**
  líquido; aproximação linear = **0,9 ns/chamada**. O `pow` é ~100× mais caro.
- **Calculado a partir do medido**: física a 2 ms = 500 passos/s × 1 chamada = **46 µs/s** (pow) vs
  **0,5 µs/s** (linear). Contra um quadro de 16,7 ms: **0,28%** vs **0,003% de um quadro por segundo**.
  Ou seja: o `pow` não é o gargalo — mas a forma linear é grátis e exata na faixa 0,6–1,6 de carga.
- Custo da corrida inteira na bancada oscilou **2,6–4,6 ms** com e sem o fator: **o ruído do instrumento
  (±0,8 ms) é maior que o efeito** — não usei essa diferença como número.

### Como medir o ganho (o número exato)

`node bench/s13.js` e `node bench/s13b.js`. Aceite, por carro: (a) **ΔET entre +0,08 e +0,15 s** para
k = 0,89 em carro que patina; (b) **ΔET = 0,000 s** em carro limitado pela embreagem (EJ25); (c) **Δ60 ft
≤ 0,005 s** (a transferência já é pequena na largada — medido +0,001); (d) `slipMax` sobe **no máximo 0,10**
(medido 0,832 → 0,931 no Corvette: menos aderência = mais escorregamento, é o esperado). Se algum desses
estourar, o fator está mal referenciado (F₀ errado ou clamp não aplicado).

**Fontes:** Wikipedia, *Tire load sensitivity* (dados de Milliken & Milliken fig. 2.9) —
<https://en.wikipedia.org/wiki/Tire_load_sensitivity> · Yoo, Kim & Lee, *Load-Sensitive Tire–Road Friction
Modeling* (Appl. Sci. 2025, 15, 12269; ajuste a Segel & Ervin: c = 0,893 passeio / 0,821 caminhão) —
<https://www.mdpi.com/2076-3417/15/22/12269> · OptimumG, *The Magic of the Magic Formula* (tabela Fy × carga) —
<https://www.optimumg.com/docs/Mechanics_Fundamentals_DaveW.pdf>

---

## Frente 28 — Controle de largada e de tração por alvo de escorregamento

### Como funciona

A força longitudinal tem **pico** em um escorregamento pequeno e cai depois: abaixo de ~0,10 o coeficiente
sobe rápido e atinge o pico no *critical slip ratio*, acima disso cai e estabiliza
(<https://arxiv.org/html/2603.09073v1>). A estratégia canônica é **fechar a malha no escorregamento** com
alvo no pico (*slip target*, fswiki): mede-se (ou estima-se) a velocidade do veículo, calcula-se
`s = (ω·r − v)/v`, e o torque é **reduzido** quando `s` passa do alvo — nunca aumentado. Para motor a
combustão o atuador mais rápido e consistente é **retardar o ponto de ignição** (Fedullo & Delagrammatikas,
SAE 2011-01-1108), não a borboleta: borboleta tem atraso de enchimento de plenum.

Duas famílias de implementação: (a) **malha fechada** — PI/PID sobre o escorregamento; (b) **saturação de
torque** — limitar o torque entregue ao que o pneu aceita naquele instante. (b) é o que a nossa física já
faz na 1ª marcha (`Ttir`, `fisica.js:403-409`).

### O problema que resolve NESTE jogo

O limitador existe, mas a janela é `var lar = rel > 0 && s.marcha === 1 && s.v < 12;` (`fisica.js:402`).
**Acima de 12 m/s na 1ª marcha ele desliga** — e é exatamente ali que o V8 de 637 Nm põe a roda a girar.
Medido no Corvette (perfil de 0,1 em 0,1 s): em `t=3,4 s`, `v=15,2 m/s`, slip 0,06; em 4,3 s, slip **0,76**
com o motor a 6.471 rpm; a roda fica **0,70 s acima de 0,15** e o pico chega a **0,83**. O `muPneu` então
corta **17,4%** da aderência (μ 1,15 → μ_liso 0,95) e a força cai — é tempo jogado fora com o pé no fundo.

Medido (base = código de hoje):

| carro | base ET | TC por pedal (PI, alvo 0,10) | limitador esticado (f = 0,93) | limitador esticado (f = 0,88) |
|---|---|---|---|---|
| Corvette | 14,432 60 ft 2,990 | **13,501 (−0,931)** | 13,906 (−0,526) | **13,383 (−1,049)** |
| Ferrari | 13,545 2,893 | **12,900 (−0,645)** | **12,843 (−0,701)** | 12,915 (−0,630) |
| EJ25 | 14,902 3,142 | 14,864 (−0,037) | 14,561 (−0,341) | 14,587 (−0,315) |

**60 ft praticamente não muda** com o limitador (+0,000 a +0,005 s em todas as variantes de fator): a largada
já estava coberta pela janela. Todo o ganho está na 1ª acima de 12 m/s e nas marchas seguintes (`slipMax` cai
de 0,83 → **0,12** no Corvette com f = 0,88). O único que mexe no 60 ft é o **PID no pedal** (−0,046 s Corvette,
−0,057 s Ferrari) — e justamente porque corta torque já dentro da janela de largada, ou seja, interfere no que
já funcionava.

**Achado que decide a implementação (o *latch*)**: com o fator **0,97** o limitador **não consegue tirar o
pneu do escorregamento**. Ele compara com o pico (`c.mu`), mas depois que a roda gira o `muPneu(s.slip)` já
está 17,4% abaixo (0,95 contra 1,15) — o torque pedido é maior que a aderência corrente, o pneu continua girando, e o limitador
fica permanentemente atrás. Medido: para a mesma janela esticada, f = 0,93 → slipMax 0,70 e −0,52 s;
f = 0,88 → slipMax 0,12 e **−1,05 s**. O número que importa não é "0,97 do pico", é "abaixo do que o pneu
aceita **agora**". Também vale para o PI: alvo **0,06** piora o carro em **+2,38 s** (o controlador corta
torque o tempo todo porque o regime normal do pneu já é 0,10) — alvo errado em malha fechada custa mais caro
que não ter controle.

### Limitações e alternativas

- **Tirar o patinamento é decisão de produto**, não só de física: parte do jogo é o jogador queimar pneu.
  Tem de ser **botão** (assistência ligada/desligada), não comportamento escondido.
- Nossa física tem **a verdade do escorregamento** (`s.v`, `s.wRoda` — nada de estimador). Carro real precisa
  estimar velocidade por roda não-motriz; aqui o problema clássico não existe. Não copie a complexidade.
- Atuadores que não temos: ignição (só teríamos via `pedal`, que já mapeia torque em `T = interp·ped^1,15`,
  `fisica.js:356`), freio por roda (não modelado) e wastegate (frente 24).
- Alternativa adaptativa: identificar o pico em tempo real pela troca de sinal da derivada da força
  (<https://pmc.ncbi.nlm.nih.gov/articles/PMC5491023>) — só vale se o pneu for parametrizável; o nosso é.

### Melhor implementação para ESTE projeto

**Não é PID.** É o limitador que já existe, com três mudanças:

```js
// (1) janela: cobrir a corrida inteira, não só v < 12
var lar = rel > 0 && (!c.tc || c.tc === 'on');
// (2) referência: aderência CORRENTE, não o pico  -> mata o latch
var muAgora = muPneu(s.slip) * (1 + (c.loadSens === undefined ? -0.11 : (c.loadSens - 1)) * (rCarga - 1));
Ttir = (0.93 * muAgora * FzL * c.roda) / (rel * 0.92);
// (3) botão: c.tc = 'on' | 'off' na tela de preparação (o jogador escolhe patinar)
```

`0,93` porque é medido: com 0,97 trava (slipMax 0,70, −0,53 s só), com 0,88 o Corvette ganha mais 0,52 s
(−1,05 s no total) mas o Ferrari **perde 0,07 s** (−0,630 contra −0,701). 0,93 é o fator que os três carros
aceitam; o ajuste fino é por carro, na ficha (`c.tcFator`), quando a 13 entrar.
Fica em **malha aberta sobre a própria curva do pneu** — sem ganho para calibrar, sem oscilação, e o mesmo
número serve para os 10 carros porque a referência é o pneu de cada um.

### Custo computacional

**Medido** na bancada: corrida completa 3,0 ms (base) vs 2,7 ms (com PI) — diferença **dentro do ruído**;
o clamp custa 1 chamada de `muPneu` + 1 divisão por passo. A 500 passos/s isso é da ordem de **1 µs/s**:
**estimado** < 0,01% do quadro. Custo real = o de qualquer linha de física: zero.

### Como medir o ganho (o número exato)

`node bench/s28.js` (PI) e `node bench/s28b.js` (janela/fator). Aceite por carro: (a) `slipMax ≤ 0,15`;
(b) ET menor, com ordem de grandeza **−1,05 s (Corvette), −0,70 s (Ferrari), −0,34 s (EJ25)**; (c) **60 ft
inalterado (±0,02 s)** — se o 60 ft mudar, o limitador mexeu na largada e não era para mexer; (d) `t > 0,15`
(segundos de patinagem) = 0,00 nos três. Na tela: o mesmo teste com o botão de assistência ON/OFF.

**Fontes:** fswiki, *Traction Control* (slip target, atuadores, TC só reduz torque) — <https://fswiki.us/Traction_Control> ·
Fedullo & Delagrammatikas, *The Traction Control System of the 2011 Cooper Union FSAE Vehicle*, SAE 2011-01-1108 —
<https://doi.org/10.4271/2011-01-1108> · *High-Slip-Ratio Control for Peak Tire–Road Friction Estimation*
(arXiv 2603.09073; pico abaixo de 0,1) — <https://arxiv.org/html/2603.09073v1> · *Tire-road friction estimation
and traction control strategy* (identificação do pico pela derivada) — <https://pmc.ncbi.nlm.nih.gov/articles/PMC5491023> ·
Universidade de Michigan, *Traction/Braking Force Distribution* (λp entre 0 e 0,15) — <https://huei.engin.umich.edu/wp-content/uploads/sites/186/2015/02/vehicle.pdf>

---

## Frente 40 — Profiling e orçamento de quadro (CPU/GPU)

### Como funciona

Orçamento é aritmética: a 60 fps cada quadro tem **16,7 ms**; acima disso o jogo perde quadro e o jogador
sente. A prática é dividir o teto por subsistema e **reprovar** quem estourar, com instrumento, não com
impressão. Instrumentos que existem no navegador:

1. **`renderer.info`** (three.js): `render.calls`, `render.triangles`, `memory.geometries`, `memory.textures`.
   Atenção à semântica: `autoReset = true` significa que os contadores **zeram a cada quadro** — ler depois de
   renderizar dá o quadro corrente, não a corrida
   (<https://raw.githubusercontent.com/mrdoob/three.js/dev/src/renderers/webgl/WebGLInfo.js>).
2. **Long Tasks API**: `PerformanceObserver({entryTypes:['longtask']})` — qualquer tarefa > **50 ms** na thread
   principal é travada visível (<https://web.dev/articles/long-tasks-devtools>).
3. **`performance.mark/measure`** por subsistema (é o que o `jogo.js` já faz em `bench()`).
4. **Query de GPU**: `EXT_disjoint_timer_query_webgl2` — `beginQuery(TIME_ELAPSED_EXT)` / `endQuery`, ler o
   resultado em quadro posterior e **descartar quando `GPU_DISJOINT_EXT` for verdadeiro** (contexto trocou)
   (<https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/>). É o **único** número
   honesto de GPU: `performance.now()` em volta de `render()` mede envio de comandos, não rasterização.
5. **Cena**: contagem de objetos por tipo (o `cena()` do jogo já faz), para achar os 20 objetos que custam 80%.

### O problema que resolve NESTE jogo

A ESTEIRA registra **"sem teto nenhum"** e uma trava de **42,7 s** na thread principal com 7 agentes no host.
Medi hoje, build no ar, headless Chromium + WebGL2, `jogo.html?carro=corvette&auto=1`, janela 1440×900
(`bench/s40.py`, mediana de 3 rodadas de 60 chamadas do instrumento do próprio jogo):

| medida | valor | vale como |
|---|---|---|
| draw calls | **95** | real (portável) |
| triângulos | **224.185** | real |
| geometrias / texturas | **67 / 28** | real |
| cena | 200 malhas + 8 instanciadas (1.908 instâncias; **1.896 pessoas** em 6 blocos) | real |
| física (`passo(0,004)` ×60) | **0,008 ms** | real (JS puro) |
| pista / partículas | **0,000 / 0,000 ms** | real |
| HUD | **0,078 ms** | real (DOM) |
| render (60×) | 33,6–117,6 ms | **NÃO vale**: SwiftShader (CPU), sem GPU no host |
| intervalo de rAF | 3 quadros em 4 s; p50 983 ms | **NÃO vale**: consequência do software raster |
| long tasks | 1 (52 ms), 0 `pageerror` | real |

Leitura: **o jogo hoje não tem problema de CPU de jogo** — física + HUD + pista + partículas somam
**0,086 ms/quadro = 0,5% do orçamento de 16,7 ms**. O que não está medido é o único item que pode estourar
num celular: **GPU**. E é justamente o que falta como instrumento.

### Limitações e alternativas

- **Sem GPU no servidor, não há número de GPU.** Qualquer "render 33 ms" que alguém citar deste host é
  rasterização em software e não descreve o celular do jogador. Não repita o número sem essa tarja.
- `EXT_disjoint_timer_query_webgl2` **não existe em todo navegador** (Safari não expõe; parte dos
  contextos móveis devolve `null`) → código tem de degradar para "não medido", nunca inventar.
- rAF em headless **para de emitir quadro quando a aba fica ociosa** — medido: 5, 2, 2 e 0 quadros em janelas
  de 3 s. Cadência de quadro só vale em navegador com tela.
- Alternativas de instrumento: Spector.js (captura de uma chamada, pesado), Chrome tracing via CDP
  (`Tracing.start`), e o `bench()` que já existe — que é o mais barato e já está no build.

### Melhor implementação para ESTE projeto

1. **Teto explícito por subsistema**, com o estado medido ao lado (para virar portão, não conselho):

| subsistema | teto | hoje |
|---|---|---|
| física (2 ms fixo) | ≤ 0,5 ms/quadro | 0,008 ms |
| HUD (DOM) | ≤ 0,5 ms/quadro | 0,078 ms |
| pista + partículas | ≤ 0,5 ms/quadro | 0,000 ms |
| script total no quadro | ≤ 2 ms | **~0,09 ms medido** (falta o laço do jogo, não instrumentado) |
| GPU | ≤ 12 ms | **não medido** (sem GPU no host) |
| draw calls | ≤ 100 (celular) / ≤ 160 (pista, portão da ESTEIRA) | **95** |
| triângulos | ≤ 250 mil (celular) / ≤ 450 mil (portão) | **224.185** |
| long task | **0** acima de 50 ms durante a corrida | 1 de 52 ms no boot |

2. **Painel de depuração atrás de `?bench=1`**: `bench()` + `renderer.info` + timer query + longtask, 1 vez
   por segundo, desenhado no canvas. Zero custo em produção (código só entra com a flag).
3. **Automação**: `bench/s40.py` roda headless e **falha** se `calls > 100` ou `tris > 250000` ou
   `pageerror > 0`. É o único jeito de impedir a regressão silenciosa — a contagem depende do **estado**
   da cena (medido hoje 95 calls / 224.185 tris no boot com `auto=1`; a ESTEIRA registrou 142 / 437.959 na
   pista em 21/11), então o portão tem de fixar **o instante da medição**, não só o número.
4. **O número de GPU vem do dono**: 1 gravação de 30 s no celular dele com `?bench=1`, e o teto de 12 ms
   passa a ser medido, não estimado.

### Custo computacional

Produção: **0** (todo o instrumento atrás da flag). Em modo bench: `bench(60)` custa 60 renderizações extras —
por isso roda 1×/s e não por quadro. `renderer.info` é leitura de contador (grátis). Timer query custa uma
sincronização assíncrona por quadro, sem `finish()`/`readPixels()` no meio do laço (isso sim travaria).

### Como medir o ganho (o número exato)

`python3 bench/s40.py` (4 s + 3 s de janelas, mediana de 3 `bench()`). O número que decide é
**`bench_mediana.calls` e `bench_mediana.tris`** (portáveis) e **`pageerrors == []`**; `render` e `raf` só
valem com GPU real. No jogo, com `?bench=1` num celular: **p95 de quadro ≤ 16,7 ms** e **0 long task > 50 ms**
durante 3 corridas seguidas.

**Fontes:** three.js, `WebGLInfo.js` (contadores e `autoReset`) —
<https://raw.githubusercontent.com/mrdoob/three.js/dev/src/renderers/webgl/WebGLInfo.js> · Khronos,
`EXT_disjoint_timer_query_webgl2` (TIME_ELAPSED_EXT, GPU_DISJOINT_EXT) —
<https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/> · web.dev, *Are long JavaScript
tasks delaying your Time to Interactive?* (long task = 50 ms; RAIL) — <https://web.dev/articles/long-tasks-devtools>

---

## Resumo da rodada 3 (para a fila)

| frente | número que decide | veredito |
|---|---|---|
| 13 load sensitivity | **+0,097 s** (Corvette) / **+0,092 s** (Ferrari) / **0,000 s** (EJ25); 60 ft +0,001 s | **entra com a 28, nunca sozinha** — é correção que deixa o cronômetro pior; 6 linhas, custo 0,9 ns/passo (linear) |
| 28 TC por alvo | **−1,049 s** (Corvette) / **−0,701 s** (Ferrari) / **−0,341 s** (EJ25); slipMax 0,83 → 0,12; 60 ft travado | **entra agora** — 3 linhas no limitador que já existe + botão ON/OFF; **não** é PID (PID com alvo errado = +2,38 s) |
| 40 orçamento | **95 calls / 224.185 tris / 0,086 ms de CPU de jogo** por quadro; GPU **não medida** | **teto aprovado com número**; falta 1 instrumento (timer query) e 1 medição no celular do dono |

Técnicas **descartadas** nesta rodada (regra 10):

- **`Math.pow` para o expoente de carga**: 93 ns/chamada vs 0,9 ns da forma linear, com diferença de ET de
  0,002 s (ruído). Fica a linear.
- **PID de escorregamento sobre o pedal**: ganha menos (−0,931 s no Corvette) que a saturação de torque
  (−1,049 s), tem ganho para calibrar por carro e degrada feio com alvo errado (+2,38 s com alvo 0,06).
- **Fator fixo 0,97 sobre o pico** no limitador esticado: trava em escorregamento (slipMax 0,70) porque
  compara com o pico e não com a aderência corrente. Tem de ser ≤ 0,93 sobre o pico, ou direto sobre `muPneu(s.slip)`.
- **Estimar velocidade do veículo por roda não-motriz** (como carro real faz): aqui `s.v` é a verdade do
  modelo. Copiar o estimador é complexidade sem função.

### Correção de estado (medida, não opinião)

**Frente 29 (aquecimento do pneu) já está no build**: `fisica.js` tem `pneuJanela` (`tIdeal`, `tLimite`,
`muFrio`, `muPassado`, `kAquec`), `fatorJanela()` e `termicaEixos()`, e o `Fgrip` multiplica por `fJan`
(`fisica.js:235-236`). A tabela marcava "a fazer" — corrigido abaixo, senão a próxima rodada duplica trabalho.
O que falta nela não é física: é **medir a janela** (slip que aquece, °C que passa do pico, ΔET de pneu frio × quente).

---

# Rodada 4 — 15/12/2026 · frentes **14** (multibody / arfagem), **15** (cinemática / anti-squat), **17** (trem de força)

**Bancada v4 — `bench/lib-jogo.js`.** [MEDIDO] Os números desta rodada são os do **carro do jogo**:
`lib-jogo.js` aplica `aplicaCaixa` (`jogo.js:469-487`), o `final` da ficha (`jogo.js:850`) e
`mu_liso`/`slip_pico` (`jogo.js:711-712`). A bancada antiga (`lib-fis.js`, v3) não aplicava:
o mesmo Corvette dá **14,432 s na v3 e 13,431 s no jogo** (−1,001 s; `bench/s17.js`).
[INFERENCIA] Logo, todo número absoluto das rodadas 2 e 3 foi medido em outro carro; o **delta**
vale como direção, o **baseline não é o do jogo** — re-medir com `lib-jogo.js` antes de aplicar.

**Defeito medido que domina as três frentes** (`fisica.js:248-263`): o pneu tem **duas fórmulas de
slip**. Sem patinar, `s.slip = (Fdem/FgripPico)·slip_pico` (≤ 0,12 → aderência no pico `c.mu`).
Ao patinar, `s.slip = (wRoda·roda − v)/v` e a força cai para `muPneu(slip)`, que em slip ≈ 1 vale
`mu_liso` (`fisica.js:223-228`). A troca é um **degrau**: [MEDIDO] no Ferrari, a 0,250 s, o `Fx` cai
de **7.395 N para 5.578 N** (−24,6%) e o slip salta de **0,101 para 1,000** num único passo de
1/60 s; no Corvette, a 0,233 s, o `Fx` sobe (3.528 → 4.656 N) porque a demanda estava abaixo da
aderência. [MEDIDO] O ET fica **descontínuo** em qualquer parâmetro que mude o instante da troca:
5 mm de `h_cg` movem o ET do Ferrari em **0,242 s** (0,360 → 13,585; 0,365 → 13,343).
Nenhuma frente de suspensão pode ser avaliada em 0,01 s de ET enquanto esse degrau existir.

## Frente 14 — Multibody dynamics: o grau de liberdade de arfagem

### Como funciona

Um modelo de meio-carro dá à massa suspensa dois graus acoplados, bounce (z) e arfagem (θ), com as
suspensões (mola + amortecedor) entre a massa e o eixo. A resposta ao degrau de momento
`m·ax·h_cg` é de **2ª ordem**: ω = 2π·fn, razão de amortecimento ζ, sobre-sinal
`1 + exp(−πζ/√(1−ζ²))` (ζ 0,3 → 1,37; ζ 0,5 → 1,16; ζ 1,0 → 1,00). Número de referência:
[FONTE: SAE 2013-36-0644, *Evaluation of the Driver Comfort in a Vehicle Model with 7 Degrees of
Freedom*, <https://doi.org/10.4271/2013-36-0644>] — "bounce 0,9–1,1 Hz, roll 1,5–2 Hz e **pitch
1–1,5 Hz**"; o modelo de 7 gdl deles tem arfagem em **1,11 Hz**. [FONTE: Journal of Sound and
Vibration (2018), <https://www.sciencedirect.com/science/article/pii/S0022460X1830405X>] — modo
bounce de 0,98 Hz com **ζ = 0,161** num half-car de suspensão pneumática. Daí a grade desta
rodada: fn 1,2–3,5 Hz **×** ζ 0,3–1,0 (a faixa física é 1–1,5 Hz; acima é teste de robustez).

Estado da arte em tempo real: [FONTE: Archut & Corves, *Systematic mapping of methods for
real-time capable multibody simulation of road vehicles using PRISMA*, Multibody System Dynamics
66:599–646 (2026), publ. 20/05/2025, <https://link.springer.com/article/10.1007/s11044-025-10081-1>]
— revisão PRISMA; **180 relatórios lidos na íntegra**, 45 excluídos nessa etapa (15 não eram
veículo de estrada, 17 não tinham modelo de suspensão, 13 não informavam o tipo de suspensão); a
§2.3.1 chama de classe própria os "modelos com massa concentrada e suspensão por tabela". O
nosso modelo é dessa classe — o artigo mostra que é o caminho normal para tempo real, não uma
preguiça nossa.

### Que problema resolve NESTE jogo

[MEDIDO] Hoje a transferência é **algébrica**, no mesmo passo da aceleração: `fisica.js:232`
(`dz = m·ax·h_cg/entre_eixos`) alimenta `Fz` na linha 233, e `fisica.js:406` repete a mesma conta
para o limite de torque do pneu. O carro não tem estado de arfagem: o pneu recebe 100% da
transferência em zero tempo e a carroceria 3D não agacha nem mergulha (não há sinal para animar a
suspensão). Um gdl de arfagem resolveria duas coisas: o **atraso** com que a carga chega ao pneu
([MEDIDO] 90% da transferência chega em **0,11–0,52 s**, `bench/s15.js` t90) e o **sinal visual**
(agachar na largada, mergulhar na freada).

### Medição — o mesmo experimento em dois carros diferentes

[MEDIDO] 2 osciladores independentes (um por sítio de aplicação, porque `fisica.js` aplica `dz` em
dois lugares), subpasso 0,5 ms, 6 valores de fn × 4 de ζ = 24 combinações por carro, ET e 60 ft
interpolados entre passos. Script `bench/s14gj.js` (jogo) e `bench/s14clean.js` (v3).

| base (ET s / 60 ft s) | Corvette | Ferrari | EJ25 | Corsa16 |
|---|---|---|---|---|
| **jogo** (`lib-jogo`) | 13,431 / 3,007 | 13,315 / 3,250 | 14,688 / 2,939 | 19,519 / 3,530 |
| **v3** (`lib-fis`) | 14,432 / 2,990 | 13,545 / 2,893 | 14,902 / 3,142 | 19,122 / 3,534 |

| ΔET (s) na grade 24 combinações | Corvette | Ferrari | EJ25 | Corsa16 |
|---|---|---|---|---|
| **v3** (conclusão da rodada anterior) | −0,011 … +0,010 | −0,034 … −0,011 | 0,000 | −0,021 … +0,008 |
| **jogo** (esta rodada) | −0,120 … +0,041 | **+0,805 … +0,912** | 0,000 | 0,000 |

[INFERENCIA] O +0,8 s do Ferrari **não é oscilação**: aparece em todas as 24 combinações, inclusive
ζ = 1,0 / fn = 3,5, que é só atraso puro. É a troca de fórmula do slip: o Ferrari (`mu 1,55`,
`mu_liso 1,00`, `dist_peso 0,42`) larga **em cima da aresta**; qualquer atraso na carga faz o pneu
entrar no ramo do `mu_liso` (1,00 em vez de 1,55, −35%) e o ET assume a outra branch. O Corvette
(`mu 1,15`, `mu_liso 0,95`) fica no mesmo ramo mas responde ±0,12 s; EJ25 (integral, `awd` → `dz=0`
em `fisica.js:232`) e Corsa16 (não patina, slipMax 0,12) ficam em **0,000**.

### Limitações e alternativas

- Um gdl de arfagem é **half-car**, não multibody: não há braços, buchas, elastokinemática. A
  revisão acima é o teto bibliográfico; nada disso cabe em 0,5 ms/quadro.
- [MEDIDO] `fisica.js` aplica `dz` em **dois** sítios (232 e 406) → o modelo precisa de **dois**
  estados; um oscilador global só (tentado antes) produz artefato. A alternativa correta é derivar
  os dois do mesmo estado, o que exige mexer na estrutura de `carregaPneu` — refatoração, não feature.
- O modelo limita `Fz` em 0,35·estático (`fisica.js:233` e `:407`), então o sobre-sinal nunca é
  visível no pneu; ele só troca o valor de pico.
- Alternativas de custo menor: (a) **só visual** — animar a suspensão por `s.ax`, sem estado novo;
  (b) filtro de 1ª ordem (mais barato, sem sobre-sinal); (c) MBS completo — fora do orçamento.

### Melhor implementação para ESTE projeto

**Decisão: não entra pela física agora; como visual, entra depois de dois pré-requisitos.**
Teorema medido, com três números: (1) não compra ET em carro fora da aresta (0,000 nos dois carros
não limitados; |Δ| ≤ 0,12 s no Corvette); (2) no Ferrari compra **+0,8 s** por efeito de degrau, o
que reescreveria a ficha do carro sem uma linha de física nova; (3) custa **+0,41 µs/passo** (+15%,
abaixo). Ordem obrigatória: **(1)** suavizar a troca de fórmula do slip (frente 12/28 já abertas);
**(2)** medir o degrau de `Fx` na troca — hoje −1.817 N (−24,6%) no Ferrari, meta ≤ 5% de `Fz`
(≈ 300 N); **(3)** só então ligar o DOF, com fn 1,5 Hz / ζ 0,5 (meio da faixa SAE), subpasso
0,5 ms e **dois** estados.

### Custo computacional

[MEDIDO] `node bench/custo3.js` (mediana de 41 repetições, 600 passos cada, aquecimento 3×):

| carro | passo base | com 2 osciladores (fn 1,5 / ζ 0,5) | delta |
|---|---|---|---|
| Corvette | 2.771 ns | 3.178 ns | **+407 ns (+14,7%)** |
| Ferrari | 2.686 ns | 3.228 ns | **+542 ns (+20,2%)** |

[MEDIDO] 804 passos por corrida de 402 m a 60 fps → **+0,33 ms por corrida** (Corvette) sobre
2,23 ms de física por corrida. [HIPOTESE] No jogo, com física medida em 0,008 ms/quadro (`s40`), o
DOF somaria ~0,001 ms/quadro — irrelevante. (O 1,254 µs/passo registrado antes era medida de tiro
único com a injeção errada; está superseded por esta tabela.)

### Como medir o ganho (o número exato)

`node bench/s14gj.js` → 24 combinações × 4 carros, ΔET por carro. **Portão:** `|ΔET| < 0,05 s` nos
4 carros **e** `slipMax`/`tAcima` na mesma classe antes e depois (senão o número é a troca de ramo,
não a arfagem). Medição auxiliar obrigatória: `node bench/degrau.js` (compara `Fx(t−dt)` com `Fx(t)`
no passo em que `s.patinando` vira true):

| carro | t (s) | Fx antes → depois (N) | Δ | slip |
|---|---|---|---|---|
| Ferrari | 0,250 | 7.395 → 5.578 | **−24,6%** | 0,101 → 1,000 |
| EJ25 | 1,300 | 10.368 → 7.361 | −29,0% | 0,119 → 0,007 |
| Corsa16 | 1,517 | 5.272 → −1.358 | −74,2% | 0,120 → 0,003 |
| Corvette | 0,233 | 3.528 → 4.656 | **+32,0%** | 0,060 → 1,000 |

O degrau tem **sinal diferente por carro** (cai onde estoura o pico, sobe onde a demanda estava
abaixo dele) — é troca de fórmula, não física. Meta: ≤ 5% de `Fz` (≈ 300 N). Todo relatório de
setup tem de vir com `slipMax` e `tAcima` ao lado do ET; sem isso, 0,8 s parece física.

### Veredito (14)

**Não entra pela física.** É visual (agachar/mergulhar) e só faz sentido depois de matar o degrau
da frente 12/28. Custo do DOF: +0,41 µs/passo. Ganho de ET: 0,000 nos carros fora da aresta.

## Frente 15 — Cinemática da suspensão: centro instantâneo e anti-squat

### Como funciona

[FONTE: openengineering.ca, *Race Vehicle Dynamics — M03 Load Transfer / L1*,
<https://openengineering.ca/race-vehicle-dynamics/modules/m03-load-transfer/l1-load-transfer.html>]
— a transferência longitudinal total é **ΔFz = m·a·h/L**; molas e barras mudam a **distribuição**
(no caso lateral, a repartição entre eixos), **não o total**. [FONTE:
<https://www.samsonperformance.com/4-link-anti-squat-instant-center-bar-spread.html>] e [FONTE:
<https://hbjssuspension.com/blog/suspension-instant-center>] — o anti-squat é a geometria que
define quanto da transferência chega pelos **links** (rígido, instantâneo) em vez de pelas molas
(deflexão, atraso):

`AS% = (altura do centro instantâneo / altura do CG) × (entre-eixos / distância horizontal do eixo
traseiro ao centro instantâneo) × 100`

com o ponto de partida de eixo rígido a **6–8 pol acima do solo e 2–4 pol atrás do eixo traseiro**.
100% de anti-squat = a suspensão não comprime sob aceleração. [NAO CONFIRMADO: fonte primária
(papel/medição) para a fórmula e para o "100% = não comprime"; os dois sites são consenso de
prática, não paper. A fórmula citada é do lado de eixo rígido/4-link; para IRS o centro é virtual.]

### Que problema resolve NESTE jogo

[MEDIDO] O modelo não tem geometria: existe **uma** alavanca, `h_cg` (`fisica.js:107`, default
0,45), aplicada algébrica e instantaneamente. Não há campo de anti-squat, e a altura do CG não é
exposta como setup ao jogador. Ou seja: o único ganho real que a cinemática poderia dar aqui é
**profundidade de setup** (mexer na altura do CG), não a geometria em si.

### Medição

**(a) repartição da transferência — `p` = fração que passa pelos links** [MEDIDO, `bench/s15.js`]:
`dz = p·dz + (1−p)·oscilador(dz)`, fn 1,5 Hz, ζ 0,5, p ∈ {1; 0,5; 0}:

| carro | p = 1 (hoje) | p = 0,5 | p = 0 | Fz a 0,10 s (p=1 / p=0) |
|---|---|---|---|---|
| Corvette | 13,433 / 3,017 | 13,450 / 3,017 | 13,333 / 3,033 | 8.298 / 7.349 N (estático 7.215) |
| Ferrari | 13,317 / 3,267 | 14,117 / 3,317 | 14,133 / 3,333 | 7.320 / 6.227 N (estático 6.086) |
| Corsa16 | 19,533 / 3,533 | 19,533 / 3,533 | 19,533 / 3,533 | 6.475 / 6.006 N (estático 5.932) |

[INFERENCIA] Com 100% nos links, em **0,10 s** o eixo traseiro já tem **+1.083 N** (Corvette) e
**+1.234 N** (Ferrari) acima do estático; com 0% chegaram **134 N** e **141 N** — ou seja,
**87,6% e 88,6% da transferência ainda não tinha chegado** (12,4% e 11,4% chegaram). É o atraso da
mola, medido diretamente no `Fz` que o pneu usa.
[MEDIDO] t90 do degrau, oscilador 2ª ordem: fn 1,2 Hz → 0,229 s (ζ 0,25) a 0,516 s (ζ 1,0);
fn 2,5 Hz → 0,110 a 0,248 s.

**(b) h_cg — o botão de setup** [MEDIDO, `lib-jogo`, `J.roda(id,{hCg})`]:

| h_cg (m) | 0,34 | 0,38 | 0,42 | 0,46 | 0,50 | 0,54 |
|---|---|---|---|---|---|---|
| Corvette ET | — | 13,479 | 13,445 | 13,431 | 13,417 | 13,419 |
| Ferrari ET | 13,652 | 13,315 | 13,315 | 13,269 | 13,257 | — |

[MEDIDO] Corvette: 0,38 → 13,479 e 0,52 → 13,406 = **−0,073 s em 14 cm** (≈ −0,005 s/cm), com pico
em 0,52 e 0,54 voltando a 13,419. A direção é contraintuitiva e é física: **subir** o CG melhora o
ET porque o carro é limitado por tração no eixo traseiro — mais transferência, mais carga, mais
aderência. Ferrari: 0,34 → 13,652 e 0,50 → 13,257 = −0,395 s, mas com os degraus da aresta. EJ25 e
Corsa: **0,000** em toda a faixa (não limitados). [MEDIDO] O Ferrari é **descontínuo**:
0,355 → 13,361; 0,360 → 13,585; 0,365 → 13,343; 0,370 → 13,395; 0,380 → 13,315.

### Limitações e alternativas

- O modelo de `p` não olha geometria nenhuma: é o **efeito** do anti-squat (partição + filtro), não
  a causa. Para ter "anti-squat%" de ficha é preciso a altura do centro instantâneo, que não existe
  para suspensão independente no nosso build.
- A fórmula de AS% vem de eixo rígido; para IRS o centro é virtual e o número depende de quando se
  mede (o blog usa "compass, not a magic number"). [NAO CONFIRMADO: paper].
- Alternativa mais barata que cinemática: **expor `h_cg` como setup** (1 campo que já existe) e
  derivar o visual da arfagem do `s.ax` (frente 14, item visual).

### Melhor implementação para ESTE projeto

1. **Expor `h_cg` como setup no jogo** (o campo já é lido em `fisica.js:107`): 0 ns de custo,
   ganho medido **−0,073 s** no Corvette em 14 cm (≈ −0,005 s/cm, pico em 0,52 m) e −0,395 s no
   Ferrari em 16 cm (com degraus), 0,000 nos outros dois. A curva é quase linear fora da aresta, e
   a direção (subir o CG) é número, não opinião.
2. **Não implementar cinemática.** `p` não compra ET (Corsa 19,533 em p = 1, 0,5 e 0) e nos carros
   na aresta o efeito é o degrau, não a cinemática (+0,82 s no Ferrari).
3. Se um dia entrar: `anti_squat` como campo de ficha (0–1) que só realiza `p` — e só depois do
   pré-requisito (1) da frente 14.

### Custo computacional

`h_cg` como setup: **0 ns** (campo já existe). `p` exigiria os 2 estados do oscilador da frente 14:
**+0,41 µs/passo** medido.

### Como medir o ganho (o número exato)

`node bench/s15.js` (anti-squat p e t90) + `J.roda(id,{hCg:h})` em passos de 2 cm. **Portão:**
varredura de `h_cg` **monótona** e sem salto > 0,05 s em passo de 2 cm; hoje o Ferrari salta 0,242 s
em 5 mm — o portão reprova e isso é informação, não ruído. Medir sempre com 60 ft junto: o `h_cg`
já aparece no 60 ft (3,032 → 2,977 s no Corvette, de 0,38 a 0,54).

### Veredito (15)

**Cinemática fica fora; setup de altura entra.** Ganho medido −0,073 s no Corvette em 14 cm de
`h_cg` (e −0,395 s no Ferrari em 16 cm, com degraus), custo zero. Anti-squat como campo só depois
de matar o degrau.

## Frente 17 — Trem de força: inércias rotacionais e perdas

### Como funciona

[FONTE: Ubysz, A., *Problems of rotational mass in passenger vehicles*, Transport Problems 5(1)
2010, <https://bibliotekanauki.pl/articles/374095.pdf>] — inércia de **roda + pneu medida** (Catia
V5, `Ik` em kg·m²): **0,435** (165/70R13), **0,56** (175/65R14), **0,69** (175/70R14), **0,77**
(195/60R15); relação cubo/roda `Io-p/Io` = **0,75–0,80**; em motores 1,0–2,0 dm³ **80–90%** da
inércia do trem do virabrequim é o **volante com embreagem**; `Ik = f(rd)` erra 10% em R13 e 1% em
R15. [NAO CONFIRMADO: fonte primária do "mass factor" de Gillespie — `γ = 1 + 0,04 + 0,0025·N²`,
a busca só devolveu cópia secundária; o PDF não baixou. O que usamos aqui é a conta refletida,
calculada por nós em `J.massaFactor`.]

[FONTE: Lacock, du Plessis, Booysen (2023), *Electric Vehicle Drivetrain Efficiency and the
Multi-Speed Transmission Question*, World Electric Vehicle Journal 14(12):342,
<https://www.mdpi.com/2032-6653/14/12/342>] — "a eficiência de uma caixa manual fica entre **92 e
97%**, conforme carga e velocidade". [FONTE: <https://x-engineer.org/drivetrain-losses-efficiency>]
— exemplo composto `0,941 · 0,98 · 0,931 · 0,98 = **84,1%**` (caixa + diferencial + juntas + pneu).
[FONTE: SAE 942274 (1994), *Manual Transmission Efficiency Trends and Characteristics*,
<https://saemobilus.sae.org/papers/manual-transmission-efficiency-trends-characteristics-942274>] —
existe; conteúdo é paywall, **não abri — não citar número**.

### Que problema resolve NESTE jogo

[MEDIDO] `fisica.js:109-110` crava **`I_motor: 0,22` e `I_roda: 2,6` para todos os carros** e
`jogo.js` **não lê** `I_motor`/`I_roda` da ficha (grep: os campos só aparecem em `fisica.js`). As
fichas já têm os valores por carro — Corvette 0,25/2,5; Ferrari 0,22/2,5; EJ25 0,18/2,4; Corsa16
0,16/1,9 — e eles são ignorados. E o rendimento é um **0,92 fixo em 5 lugares** (`fisica.js:142`,
`:150`, `:408`, `:428`, `:454`), aplicado à conversão de torque do pneu — não existe diferencial
nem semi-eixo com perda própria.

### Medição

**(a) a bancada antiga media outro carro** [MEDIDO, `bench/s17.js`]:

| carro | v3 (ET) | jogo (ET) | dif | 60 ft (jogo) | trap (km/h) |
|---|---|---|---|---|---|
| Corvette | 14,432 | **13,431** | −1,001 | 3,007 | 195,4 |
| Ferrari | 13,545 | 13,315 | −0,230 | 3,250 | 201,1 |
| EJ25 | 14,902 | 14,688 | −0,214 | 2,939 | 162,0 |
| Corsa16 | 19,122 | 19,519 | +0,397 | 3,530 | 118,5 |

**(b) fator de massa girante** `γ = 1 + (I_roda + I_motor·rel²)/(m·r²)`, 1ª → última marcha
[MEDIDO, `J.massaFactor`]: Corvette **1,127 → 1,020** (meq 180 → 28 kg); Ferrari **1,346 → 1,032**
(514 → 48 kg); EJ25 **1,469 → 1,046** (595 → 58 kg); Corsa16 **1,682 → 1,058** (668 → 57 kg).
[INFERENCIA] É o número que explica por que alongar a relação rende: na 1ª do Corsa quase 40% da
massa equivale a inércia girante.

**(c) varredura — quanto custa cada parâmetro** [MEDIDO, `bench/s17.js`, ET s]:

| parâmetro | 1º valor | 2º | 3º | 4º | 5º |
|---|---|---|---|---|---|
| `I_roda` (Corvette) | 2,6 → 13,431 | 4,0 → 13,476 | 5,0 → 13,492 | 6,5 → 13,526 | 8,0 → 13,537 |
| `I_motor` (Corvette) | 0,12 → 13,175 | 0,22 → 13,431 | 0,30 → 13,579 | 0,40 → 13,718 | 0,55 → 13,878 |
| rendimento (Corvette) | 0,95 → 13,295 | 0,92 → 13,431 | 0,88 → 13,650 | 0,841 → 13,882 | — |

[MEDIDO] Derivadas (Corvette): `I_roda` ≈ **+0,020 s por kg·m²**; `I_motor` ≈ **+0,015 a +0,019 s
por 0,01 kg·m²** (não linear: 0,22→0,30 dá +0,148 s, 0,40→0,55 dá +0,160 s); rendimento ≈
**+0,05 s por −1%**. [MEDIDO] Corsa16 é o mais sensível:
`I_motor` 0,22 → 0,40 = 19,519 → 20,428 (**+0,909 s**); `I_roda` 2,6 → 8,0 = **+0,379 s**.

**(d) o que exatamente a ficha compraria** [MEDIDO]: aplicar `I_motor`/`I_roda` da ficha, com
caixa/final/`mu_liso` do jogo:

| carro | hoje | ficha aplicada | Δ |
|---|---|---|---|
| Corvette (0,25 / 2,5) | 13,431 | 13,512 | **+0,081** |
| Ferrari (0,22 / 2,5) | 13,315 | 13,298 | −0,017 |
| EJ25 (0,18 / 2,4) | 14,688 | 14,518 | **−0,170** |
| Corsa16 (0,16 / 1,9) | 19,519 | 19,155 | **−0,364** |

[INFERENCIA] O `0,22/2,6` global **não** é um default neutro: ele penaliza o carro leve (Corsa,
que deveria ser 0,16/1,9) em 0,36 s. A ficha já tem o número certo; o jogo só não lê.

### Limitações e alternativas

- Ubysz mediu R13–R15 (0,435–0,77 kg·m² por roda). [NAO MEDIDO] não há valor medido para R19/R20
  com freio grande: o Corvette pode estar subestimado em `I_roda` (2,5 é "4 rodas + semi-eixos"
  contra 1,74–3,08 kg·m² de 4 rodas de compacto) — **não chutamos**; quem tiver a roda na bancada
  mede. O experimento `corrigido` (×2,5 em `I_roda`, ×1,3 em `I_motor`, rendimento 0,90) dá
  **+0,359 / +0,364 / +0,292 / +0,263 s** — é teto de sensibilidade, **não** correção a aplicar.
- O `0,92` do código não é "rendimento da caixa": ele entra na conversão de torque em 5 sítios,
  incluindo o limite de tração (`fisica.js:408`) e a carga do pneu (`:428`, `:454`). Usar um número
  só para tudo é impreciso; separar caixa (92–97%) de diferencial+juntas (que existe na literatura
  como ~0,98 e ~0,93 no exemplo composto) exigiria modelar o diferencial — frente 18.

### Melhor implementação para ESTE projeto

1. **Ler `I_motor`/`I_roda` da ficha** em `criaFisicaDe` (`jogo.js:711-712`, ao lado de `mu_liso` e
   `slip_pico`): **2 linhas, 0 ns**. Efeito medido: tabela (d) — +0,081 s Corvette, −0,017 Ferrari,
   −0,170 EJ25, −0,364 Corsa16. Sem isso a ficha mente sobre si mesma.
2. **Deixar o rendimento em 0,92 e documentar** que é "só a caixa" (dentro da faixa 92–97% da
   literatura). Baixar para 0,88 custa **+0,22 s** no Corvette — é decisão de balanceamento, não
   correção, e não deve entrar de carona numa rodada de física.
3. **Produto na tela, custo zero:** mostrar o **fator de massa por marcha** no boxe/garagem
   (`J.massaFactor` já calcula: Corvette 1,127 na 1ª, 1,020 na 6ª). Vira número de setup — "esta
   relação custa 13% de massa girante na 1ª" — e transforma um parâmetro invisível em escolha.

### Custo computacional

Ler 2 campos da ficha: **0 ns**. Exibir o fator de massa: 1 multiplicação por marcha, na tela de
preparação (fora do quadro de jogo). Nada entra no passo de física.

### Como medir o ganho (o número exato)

`node bench/s17.js`. **Portão:** `dif v3 × jogo` tem de ser **0,000** em todos os carros (hoje
−1,001 no Corvette, o que reprova a bancada antiga) e o `cfg.I_motor`/`cfg.I_roda` impressos têm de
ser os da ficha. O número que fecha a frente é a coluna Δ da tabela (d): +0,081 / −0,017 / −0,170 /
−0,364 s, e a reação do `slipMax` (hoje 1,00 no Corvette e no Ferrari) em cada carro.

### Veredito (17)

**Entra já e custa 0 ns:** ler `I_motor`/`I_roda` da ficha (2 linhas) + fator de massa na tela.
Rendimento fica em 0,92 e documentado. `I_roda` do Corvette/Ferrari: **não medido** — não mexer
sem medida.

---

## Resumo da rodada 4 (para a fila)

| frente | número que decide | veredito |
|---|---|---|
| 14 multibody/arfagem | ΔET **0,000** (EJ25, Corsa), **±0,12 s** (Corvette), **+0,81…+0,91 s** (Ferrari, degrau do slip); custo **+0,41 µs/passo (+15%)** | **não entra pela física**; visual só depois de matar o degrau |
| 15 cinemática/anti-squat | `h_cg`: **−0,073 s** (Corvette, 14 cm) / −0,395 s (Ferrari, 16 cm, com degraus); anti-squat p = 0/0,5/1: **0,000** no Corsa, +0,82 s no Ferrari; atraso da mola: **88% da carga não chegou a 0,10 s** | **não implementar cinemática; expor `h_cg` como setup** (0 ns) |
| 17 trem de força | ficha ignorada: aplicar `I_motor`/`I_roda` = **+0,081 / −0,017 / −0,170 / −0,364 s**; fator de massa **1,13–1,68** na 1ª; rendimento ~**0,05 s por 1%**; bancada v3 × jogo = **−1,001 s** | **entra já: 2 linhas + fator de massa na tela; 0 ns** |

Técnicas **descartadas** nesta rodada (regra 10):

- **Oscilador de arfagem com estado global único**: `fisica.js` aplica `dz` em dois sítios (232 e
  406); um estado só duplica o mesmo atraso nos dois e gera artefato. Fica "um estado por sítio".
- **Avaliar suspensão em ET de tiro único**: o ET do Ferrari anda 0,242 s com 5 mm de `h_cg`
  (`fisica.js:248-263`, degrau de slip). Medida de suspensão sem `slipMax`/`tAcima` ao lado é
  ruído; fica a grade + a medida do degrau.
- **`I_roda` × 2,5 "corrigido"**: +0,36 s nos carros, mas o valor de R19/R20 não está medido em
  fonte — o experimento fica registrado como teto de sensibilidade, não como correção.
- **Rendimento 0,90/0,88 aplicado junto com a inércia**: os dois efeitos se somam e viram decisão
  de balanceamento disfarçada de física. Fica separado.

### Correção de estado (medida, não opinião)

**A bancada `lib-fis.js` (v3) mede outro carro.** [MEDIDO] Corvette: 14,432 s (v3) × 13,431 s
(jogo) = **−1,001 s**; Ferrari −0,230; EJ25 −0,214; Corsa16 +0,397 (`bench/s17.js`). Causa: a v3
não aplica `aplicaCaixa`, o `final` da ficha nem `mu_liso`/`slip_pico` — o jogo faz
(`jogo.js:469-487`, `:711-712`, `:850`). O que muda: **todo baseline absoluto das rodadas 2 e 3
(13, 28, 40) foi medido na v3**; os deltas continuam válidos como direção, mas o portão de
aplicação tem de ser re-medido em `bench/lib-jogo.js`. Corrigido no acervo por esta rodada.
