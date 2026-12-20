/* lab-inercia.js — LABORATÓRIO DE FÍSICA DA ARRANCADA (v2, 17/11/2026)
 *
 * O que este arquivo faz, em ordem:
 *   1) FÍSICA em passo fixo de 2 ms (determinística, independente do fps):
 *      v (m/s) E w da roda motriz são estados separados — a roda pode patinar com o carro
 *      parado, que é o que permite burnout e largada de verdade;
 *      embreagem com capacidade de torque (trava quando acoplada, escorrega quando não);
 *      câmbio de 7 marchas com 3 modos (automático, borboleta sem desacoplar, manual com
 *      embreagem); nitro; pneu com curva de escorregamento; transferência de carga; arfagem
 *      de 1 GDL (mola + amortecedor); temperatura e fumaça.
 *   2) MOTOR: o torque da física vem de uma CURVA rpm->N·m medida de ficha (não do wasm).
 *      Escolha validada pelo GPT (17/11): o `torqueNm` da fachada do engine_sim não tem
 *      timestamp/idade, depende do áudio estar rodando e é grandeza de bancada — usar isso
 *      como força motriz mistura o relógio do áudio com o relógio da física. O engine_sim
 *      entra como SOM + giro (alvo do dinamômetro), que é o que ele faz bem.
 *   3) CENA: carro real (/models/ferrari-opt.glb) em câmera de lado ORTOGRÁFICA, asfalto que
 *      rola com a distância física integrada (nada de velocidade visual independente), rodas
 *      girando pelo w integrado, e fosso de fumaça no pneu traseiro.
 *   4) HUD: painel oficial do jogo (hud-lab.js, cópia do /hud.js) recebendo o estado por um
 *      ADAPTADOR — o HUD não vira modelo físico, só lê.
 *   5) SOM: /_lab/motor_main.js (MotorLab) — engine_sim no Worker -> AudioWorklet.
 *
 * TECLAS: ESPAÇO acelerar · B frear · ↑/↓ (ou E/Q) marcha · SHIFT embreagem (só no manual)
 *         N nitro · R reinicia · M liga o som.
 */
window.LabInercia = (function () {
  'use strict';

  var G = 9.81, TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function num(v, d) { return (isFinite(v) ? v : 0).toFixed(d === undefined ? 0 : d); }

  // =========================================================== PARÂMETROS (sliders)
  // Ferrari 458 Italia — ficha real (fastestlaps + Wikipédia, conferida na skill):
  // 1.485 kg · entre-eixos 2,65 m · 42% do peso na frente · roda 0,335 m ·
  // 7 marchas (3,37 2,42 1,79 1,42 1,13 0,92 0,79) · diferencial 4,44 · corte 9.000 rpm
  var P = {
    massa: 1485, dist: 42, hcg: 0.47, eixos: 2.65,
    mola: 62, amort: 6.0, mu: 1.25,
    cv: 562, redline: 9000, idle: 900,
    modo: 'dct',              // 'auto' | 'dct' | 'manual'
    freioFrente: 0.68,        // repartição do freio: 68% na frente (line lock no burnout)
    freioG: 1.22,             // capacidade de frenagem em g (458: 100-0 em 32,2 m)
    nitroKg: 2.2,
    tanqueL: 78,             // 458 Italia: 78 litros
    bsfc: 300,               // g/kWh de gasolina (faixa 280-320)
    tc: true,                 // controle de tração (desligar = ver o borrachão)
    // ---- AMBIENTE (mundo real): ar com densidade calculada, vento com direção, pista com greide
    tempC: 25,                // °C
    pressaoKPa: 101.325,      // kPa (absoluta, ao nível do mar)
    umidade: 0.50,            // 0..1
    altitudeM: 0,             // m — corrige a pressão se o dono quiser subir a serra
    ventoKmh: 0,              // km/h
    ventoDir: 0,              // 0 = DE FRENTE · 180 = DE CAUDA · 90 = lateral
    rampaPct: 0,              // % de greide: +  = subida, − = descida
    rhoRef: 1.225
  };
  var RHO0 = 1.225;
  var CAIXA = {
    marchas: [3.37, 2.42, 1.79, 1.42, 1.13, 0.92, 0.79],
    final: 4.44,
    roda: 0.335,
    cdA: 0.34 * 2.0,          // 0,68 m²
    eff: 0.92                 // perda de transmissão
  };

  // CURVA DE TORQUE (N·m por rpm) — calibrada na ficha do F136 V8:
  // 540 N·m a 6.000 · 80% do torque (=432) já a 3.250 · livre até 9.000.
  var CURVA = [
    [  900, 300], [1500, 380], [2500, 400], [3250, 432], [4500, 497],
    [ 6000, 540], [7000, 524], [8000, 486], [9000, 443]
  ];
  function torqueCurva(rpm) {
    if (!(rpm > 0)) return 0;
    if (rpm <= CURVA[0][0]) return CURVA[0][1];
    for (var i = 1; i < CURVA.length; i++) {
      if (rpm <= CURVA[i][0]) {
        var a = CURVA[i - 1], b = CURVA[i];
        var t = (rpm - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return CURVA[CURVA.length - 1][1];
  }

  // =========================================================== ESTADO
  var S = {
    v: 0,           // m/s — velocidade do carro
    x: 0,           // m — distância integrada (o mundo rola por cima disto)
    w: 0,           // rad/s — velocidade angular da RODA MOTRIZ (traseira)
    wMot: 0,        // rad/s — virabrequim
    a: 0,           // m/s²
    marcha: 0,      // 0 = N
    emTroca: 0,     // s restantes de corte de troca
    travada: true,  // embreagem travada (1 DGL) ou escorregando (2 DGL)
    Tc: 0,          // torque no eixo (N·m) — leitura
    Te: 0,          // torque do motor (N·m) — leitura
    Fx: 0,          // força no pneu (N) — leitura
    slip: 0,        // escorregamento da roda motriz (-1..1)
    temp: 25,       // °C do pneu
    theta: 0,       // rad — arfagem 1 GDL (física de transferência)
    phi: 0,         // rad — arfagem do CORPO (suspensão 4 GDL, é a que vai para a tela)
    dtheta: 0,
    nitro: 2.2,     // kg na garrafa
    fuelL: 78,      // litros no tanque
    nitroOn: false,
    // BALANÇO DE ENERGIA (J): motor entra, embreagem/arrasto/freio dissipam.
    // We_in - ΔKE = Edis_emb + Earr + Efrei deve fechar (tolerância de integração).
    We_in: 0, EdisEmb: 0, Earr: 0, Efrei: 0, Epneu: 0, Etrans: 0, KE0: null,
    t: 0,           // s de simulação
    cortou: false,
    rpmAlvo: 900
  };
  var ent = { pedal: 0, freio: 0, embreagem: 0 };

  function reset() {
    S.v = 0; S.x = 0; S.w = 0; S.wMot = P.idle * TAU / 60; S.a = 0; S.emTroca = 0;
    S.marcha = 1; S.slip = 0; S.temp = 25; S.theta = 0; S.dtheta = 0; S.nitro = P.nitroKg;
    S.fuelL = P.tanqueL;
    perfil.length = 0;
    SUS.zs = 0; SUS.vs = 0; SUS.phi = 0; SUS.w = 0; SUS.zuf = 0; SUS.vuf = 0;
    SUS.zur = 0; SUS.vur = 0; SUS.fimCursoF = 0; SUS.fimCursoR = 0;
    recalculaMola();
    S.We_in = 0; S.EdisEmb = 0; S.Earr = 0; S.Efrei = 0; S.Epneu = 0; S.Etrans = 0; S.KE0 = null;
    S.nitroOn = false; S.t = 0; S.cortou = false; S.Tc = 0; S.Te = 0; S.Fx = 0;
    S.rpmAlvo = P.idle;
    trocaT = 0;                       // sem isto a 2ª rodada herda o relógio da 1ª
    ent.pedal = 0; ent.freio = 0; ent.embreagem = 0; ent.nitro = false;   // RESET solta os pedais
    if (window.__fumaca) window.__fumaca.limpa();
  }

  // =========================================================== FÍSICA
  // =========================================================== SUSPENSÃO 4 GDL
  // Modelo do GPT (rodada 3): carroceria em heave (zs) + pitch (phi), mais as massas não
  // suspensas de cada eixo (zuf, zur). É isto que responde "como a suspensão se comporta numa
  // descida, numa subida, num buraco e num ressalto" — e mede perda de contato do pneu.
  var SUS = {
    zs: 0, vs: 0, phi: 0, w: 0, zuf: 0, vuf: 0, zur: 0, vur: 0,
    ms: 0, Ip: 0, muf: 42, mur: 46,
    kf: 0, kr: 0, cf: 0, cr: 0, kt: 230000, ct: 1400,
    xf: 0, xr: 0, Ff: 0, Fr: 0, Ftf: 0, Ftr: 0, contF: 1, contR: 1,
    cursoF: 0, cursoR: 0, fimCursoF: 0, fimCursoR: 0, eventos: []
  };
  function recalculaMola() {
    var L = P.eixos, bF = (P.dist / 100) * L, aT = L - bF;
    SUS.ms = P.massa * 0.90;
    SUS.Ip = SUS.ms * (L * L) / 12 + SUS.ms * 0.10;
    // rigidez por eixo: mola por roda x 2 (a mola do slider é por roda)
    SUS.kf = P.mola * 1000 * 2;
    SUS.kr = P.mola * 1000 * 2 * 1.15;        // traseira um pouco mais firme (traseira motriz)
    SUS.cf = P.amort * 1000;
    SUS.cr = P.amort * 1000 * 1.1;
    SUS.aT = aT; SUS.bF = bF;
    SUS.xf = bF; SUS.xr = -aT;                // posição dos eixos em relação ao CG
  }

  // PERFIL DO PISO: buracos e ressalto. Cada evento é {x0, comp, altura} (altura < 0 = buraco).
  var perfil = [];
  function zPiso(x) {
    var z = 0;
    for (var i = 0; i < perfil.length; i++) {
      var e = perfil[i], d = x - e.x0;
      if (d > -e.comp / 2 && d < e.comp / 2) {
        z += e.altura * 0.5 * (1 + Math.cos(2 * Math.PI * d / e.comp));   // cosseno suave
      }
    }
    return z;
  }
  function injetaPiso(alturaM, compM) {
    perfil.push({ x0: S.x + 25, comp: compM || 1.6, altura: alturaM });
    if (perfil.length > 12) perfil.shift();
    return perfil[perfil.length - 1];
  }

  // =========================================================== MASSAS E INÉRCIA
  var I_MOT = 0.32;     // kg·m² — virabrequim + volante de um V8 (0,22 girava rápido demais)
  var J_RODA = 2.2;     // kg·m² — par de rodas motrizes + semi-eixos
  var T_CAP_MAX = 520;  // N·m — capacidade da embreagem
  // RIGIDEZ do acoplamento: 9 N·m/(rad/s) escorregava ~250 rpm mesmo com a embreagem fechada
  // (medido: embreagem nunca "travava"). 200 trava com ~1 rad/s de escorregamento.
  var CLUTCH_K = 200;

  function relTotal() { return S.marcha > 0 ? CAIXA.marchas[S.marcha - 1] * CAIXA.final : 0; }

  // Giro que a marcha g produziria NA VELOCIDADE DO CARRO. A troca é decidida por este
  // número, não pelo giro do motor: com o pneu patinando o motor está a 8.800 rpm e o carro
  // a 12 km/h — trocar pelo giro do motor fazia o câmbio pular 1ª->6ª em 0,9 s (medido).
  function rpmNaMarcha(g) {
    if (g < 1) return 0;
    return (S.v / CAIXA.roda) * (CAIXA.marchas[g - 1] * CAIXA.final) * 60 / TAU;
  }

  // SUSPENSÃO: leitura derivada do modelo validado (não uma integração nova e instável).
  // Curso = carga na mola / rigidez da mola. Perda de contato = quando o piso pede mais
  // aceleração de queda do que a gravidade entrega (a_req = v² · curvatura do perfil > g).
  function funSusp(dt, R, rho) {
    if (!SUS.ms) recalculaMola();
    var kRoda = P.mola * 1000;                              // N/m por roda
    var estF = P.massa * G * (P.dist / 100) / 2;            // N por roda dianteira (parado)
    var estR = P.massa * G * (1 - P.dist / 100) / 2;        // N por roda traseira
    var cF = (S.FzFrente / 2 - estF) / kRoda;               // m — compressão positiva
    var cR = (S.FzTras / 2 - estR) / kRoda;
    SUS.cursoF = cF; SUS.cursoR = cR;
    // batentes: 90 mm de compressão e 70 mm de extensão úteis
    var fimF = cF > 0.09 || cF < -0.07, fimR = cR > 0.09 || cR < -0.07;
    if (fimF) SUS.fimCursoF++;
    if (fimR) SUS.fimCursoR++;
    // perfil do piso nos dois eixos
    var zpf = zPiso(S.x + SUS.xf), zpr = zPiso(S.x + SUS.xr);
    // curvatura local do perfil (diferença finita de 5 cm)
    var d2f = (zPiso(S.x + SUS.xf + 0.05) - 2 * zpf + zPiso(S.x + SUS.xf - 0.05)) / 0.0025;
    var d2r = (zPiso(S.x + SUS.xr + 0.05) - 2 * zpr + zPiso(S.x + SUS.xr - 0.05)) / 0.0025;
    var aReqF = S.v * S.v * Math.abs(d2f), aReqR = S.v * S.v * Math.abs(d2r);
    var perdeF = aReqF > G * 1.15, perdeR = aReqR > G * 1.15;
    SUS.contF = perdeF ? 0 : 1;
    SUS.contR = perdeR ? 0 : 1;
    SUS.Ff = S.FzFrente / 2; SUS.Fr = S.FzTras / 2;
    SUS.Ftf = SUS.contF ? S.FzFrente / 2 : 0;
    SUS.Ftr = SUS.contR ? S.FzTras / 2 : 0;
    SUS.zs = (cF + cR) / 2 * -1;                            // heave aproximado (m)
    SUS.phi = S.theta;                                      // arfagem do 1 GDL validado
    S.phi = S.theta;
    SUS.aReqF = aReqF; SUS.aReqR = aReqR;
  }

  function passo(dt) {
    var m = P.massa, R = CAIXA.roda;
    var rel = relTotal();
    var ped = clamp(ent.pedal, 0, 1);
    var freio = clamp(ent.freio, 0, 1);
    var rpmMot = S.wMot * 60 / TAU;
    if (S.KE0 === null) S.KE0 = 0.5 * m * S.v * S.v + 0.5 * J_RODA * S.w * S.w + 0.5 * I_MOT * S.wMot * S.wMot;

    // ---------------- 1) MOTOR: curva × pedal + atrito + lenta + corte
    // O atrito é obrigatório: sem ele o motor em NEUTRO acelera sem carga e vai ao corte
    // (medido: 881 rpm -> 9.001 rpm num piscar). O governador só existe perto da lenta.
    var Te = torqueCurva(rpmMot) * ped;
    var atrito = -(12 + 7 * rpmMot / 1000) * (1 - Math.min(1, ped * 1.3));
    // ---------------- MARCHA LENTA: PI com atraso de admissão + variação de combustão
    // O governador anterior era P puro (ganho 0,5) e cravava 900,0 rpm EXATOS — era daí que vinha
    // a sensação de "som forjado": motor real caça a lenta. Agora: integrador com anti-windup,
    // atraso de ~40 ms (coletor/ECU) e variação ciclo a ciclo da combustão (±1,5% no torque,
    // maior na lenta, como em motor de verdade). Tudo determinístico (LCG), não é ruído aleatório.
    // Ajustes da revisão do GPT (18/11): (a) o erro é medido na rpm ATUAL — o atraso de admissão
    // pertence ao ATUADOR, não à medição; (b) anti-windup de verdade: só integra quando não está
    // saturando (ou quando ajuda a sair); (c) decaimento por TEMPO, não por passo de simulação;
    // (d) faixa ampliada até idle*2,2 com autoridade negativa, senão o motor dispara.
    if (S.govInteg === undefined) { S.govInteg = 0; S.govAplic = 0; S.rng = 12345; }
    var errL = P.idle - rpmMot;
    var govCmd = 0, uP = 0.32 * errL + S.govInteg;
    if (ped < 0.06 && rpmMot < P.idle * 2.2) {
      if ((uP < 130 || errL < 0) && (uP > -110 || errL > 0)) {
        S.govInteg = Math.max(-70, Math.min(70, S.govInteg + 1.5 * errL * dt));
      }
      govCmd = Math.max(-110, Math.min(130, 0.32 * errL + S.govInteg));
    } else { S.govInteg *= Math.exp(-dt / 0.40); }
    // atraso de admissão: constante de tempo de 40 ms no comando (primeira ordem)
    S.govAplic += (1 - Math.exp(-dt / 0.040)) * (govCmd - S.govAplic);
    var gov = S.govAplic;
    // VARIAÇÃO CICLO A CICLO DA COMBUSTÃO precisa entrar no torque GERADO (curva + governador),
    // não no resultado líquido: na lenta o torque gerado é cancelado pelo atrito, então variar o
    // líquido dava 0. É o gerado que pulsa — e é por isso que motor real caça a lenta.
    S.rng = (S.rng * 1103515245 + 12345) & 0x7fffffff;
    var rn = (S.rng / 0x7fffffff) - 0.5;                 // -0,5..0,5
    S.combVar = (S.combVar || 0) * 0.90 + rn * 0.16;     // passeio lento, determinístico
    var gerado = (Te + gov) * (1 + S.combVar * (1 - 0.55 * ped));
    Te = gerado + atrito;
    if (S.emTroca > 0) { Te *= 0.05; S.emTroca = Math.max(0, S.emTroca - dt); }
    if (rpmMot >= P.redline) { Te = Math.min(Te, 0); S.cortou = true; } else S.cortou = false;
    if (rpmMot > P.redline + 150) Te = -60;

    // ---------------- 1b) NITRO: +18% de torque com pedal acima de 85% (≈100 cv em cima de 562)
    S.nitroOn = !!ent.nitro && ped > 0.85 && S.nitro > 0.01 && rpmMot < P.redline;
    if (S.nitroOn) { Te *= 1.18; S.nitro = Math.max(0, S.nitro - dt * 0.11); }

    // ---------------- 1c) COMBUSTÍVEL: potência no eixo / BSFC / densidade da gasolina.
    // O tanque estava no laboratório de motor e vem junto: 78 L a 300 g/kWh.
    var potKW = Math.max(0, Te * (S.wMot || 0)) / 1000;
    // kW -> g/h -> kg/h -> kg/s -> L/s (faltava o /3600: queimava 21 L por segundo)
    S.fuelL = Math.max(0, S.fuelL - (potKW * P.bsfc / 1000 / 3600 / 0.745) * dt);
    var semComb = S.fuelL <= 0.05;
    if (semComb) Te = 0;


    // ---------------- 1d) AR DO MUNDO: densidade por temperatura, pressão e umidade
    var Tc = P.tempC, TK = Tc + 273.15;
    var es_ = 610.94 * Math.exp(17.625 * Tc / (Tc + 243.04));      // Pa — Magnus
    var e_ = Math.max(0, Math.min(1, P.umidade)) * es_;
    var pAbs = P.pressaoKPa * 1000;
    if (P.altitudeM > 0) pAbs = 101325 * Math.pow(1 - 2.25577e-5 * P.altitudeM, 5.25588);
    var rho = (pAbs - e_) / (287.05 * TK) + e_ / (461.5 * TK);
    S.rho = rho;
    // potência do aspirado cai com a densidade do ar (≈ ar admitido): 9% a 1.000 m
    var fAr = Math.pow(rho / RHO0, 0.9);
    if (ped > 0.15) Te *= fAr;

    // ---------------- 1e) GREIDE: gravidade na rampa e normal do piso
    var thRampa = Math.atan(P.rampaPct / 100);
    var senR = Math.sin(thRampa), cosR = Math.cos(thRampa);
    var Fgrav = -m * G * senR;                                     // sobe = resiste
    var Nnormal = m * G * cosR;

    // ---------------- 2) CARGA NO EIXO (transferência usa a aceleração do passo anterior)
    var bFrente = (P.dist / 100) * P.eixos;        // distância do CG ao eixo dianteiro
    var aTras = P.eixos - bFrente;                 // distância do CG ao eixo traseiro
    var FxLongTotal = m * S.a - Fgrav;             // força horizontal líquida nos contatos
    var FzTras = Math.max(0, (aTras * Nnormal + P.hcg * FxLongTotal) / P.eixos);
    var FzFrente = Math.max(0, (bFrente * Nnormal - P.hcg * FxLongTotal) / P.eixos);
    var mu = P.mu * (1 - Math.min(0.30, Math.max(0, (S.temp - 25) / 300)));
    var FzMax = mu * FzTras;

    // ---------------- 3) CONTROLE DE TRAÇÃO (liga/desliga no painel)
    // Sem ele, em 1ª a roda recebe 7.100 N·m de torque contra 2.970 N·m de aderência e o
    // carro sai patinando até o corte (medido: 0-100 em 8 s). Com ele, o motor entrega
    // exatamente o torque que o pneu aceita — é o que a ECU da 458 faz. Desligado, o
    // laboratório mostra o borrachão de verdade.
    var limitou = false;
    if (P.tc && rel > 0 && freio < 0.1) {
      var Tlim = (FzMax * R) / (rel * CAIXA.eff);
      // Não basta LIMITAR no torque de aderência: 1% de excesso já acelera a roda sem parar
      // (medido: a roda fugia para escorregamento 1 e cozinhava o pneu a 100 °C, o que
      // derrubava o µ e o 0-100 ia para 7 s). O controle real é um REGULADOR de escorregamento:
      // mira 12% (o pico da curva do pneu) e corta proporcionalmente ao excesso.
      var sAbs = Math.abs(S.slip);
      var ganho = clamp(1.06 - 5 * Math.max(0, sAbs - 0.11), 0.10, 1.06);
      var alvoLim = Tlim * ganho;
      if (Te > alvoLim) { Te = alvoLim; limitou = true; }
      S.Tlim = alvoLim;
    }
    // ---------------- 3b) LARGADA: EMBREAGEM PATINANDO COM LIMITE DE ADERÊNCIA
    // Defeito medido (18/11): embreagem fechada a 0 km/h -> a roda ARRASTAVA o motor até 452 rpm
    // em 1ª (Te 30 N·m) e o 0-100 saía em 4,65 s contra 3,4 s do 458 real. Não é falta de potência:
    // é largar sem patinar. (Soltar a embreagem por déficit de rpm foi pior: 5,68 s, chattering.)
    // Mecânica correta: com a embreagem patinando, quem manda é a ADERÊNCIA — a embreagem transmitir
    // no máximo o torque que o pneu aceita, e o motor não entrega mais do que a embreagem aceita
    // (senão ele dispara até o corte). O pneu fica no pico e o motor não é arrastado.
    // Vale só com TC ligado e sem freio: com TC desligado o borrachão tem que acontecer.
    var Ttra = 0, largada = false, fSobe = 0;
    if (P.modo !== 'manual' && P.tc && freio < 0.1 && rel > 0 && ped > 0.25 && S.v < 45 &&
        S.wMot > S.w * rel + 15) {                    // roda mais lenta que o motor = patinando
      Ttra = (FzMax * R) / (rel * (CAIXA.eff || 1));  // N·m no volante
      var rpmOk = Math.min(P.redline * 0.55, 2600 + 1600 * ped);
      // a embreagem chega ao limite de aderência em ~55% do giro de largada (medido: com a rampa
      // até o giro cheio o carro andava só 2,4 km/h em 0,3 s e o 0-100 ficava em 4,32 s)
      fSobe = clamp((rpmMot - P.idle) / Math.max(1, rpmOk * 0.55 - P.idle), 0, 1);
      largada = true;
      if (fSobe > 0.9 && Te > Ttra) { Te = Ttra; limitou = true; }   // segura no giro de largada
    }
    S.Te = Te; S.limitouTe = limitou;                 // Te AGORA é o que o motor entrega de fato
    S.We_in += Te * S.wMot * dt;

    // ---------------- 4) EMBREAGEM
    var acoplaAlvo = 1;
    if (P.modo === 'manual') acoplaAlvo = clamp((0.45 - clamp(ent.embreagem, 0, 1)) / 0.45, 0, 1);
    if (S.emTroca > 0 && P.modo === 'manual') acoplaAlvo = 0;
    // LAUNCH CONTROL: com SHIFT segurado em auto/DCT a embreagem abre (o motor sobe de giro sem
    // carro andar); ao soltar, a largada sai com o motor já cheio. É o SHIFT+espaço que o dono pediu.
    if (P.modo !== 'manual' && ent.embreagem > 0.5) acoplaAlvo *= 0.06;
    // parado, pé fora, marcha engatada: embreagem aberta (é o que a DCT faz — sem arrasto)
    if (P.modo !== 'manual' && S.v < 1.5 && ped < 0.02) acoplaAlvo *= 0.12;
    var acopla = acoplaAlvo;
    S.acopla = acopla;

    var wRoda = S.w, wMot = S.wMot;
    var Tcap = acopla * T_CAP_MAX;
    if (limitou && S.v < 1.5) Tcap = Math.min(Tcap, (S.Tlim || 0) * 1.05);
    // 4b) LARGADA: a embreagem patina, mas só pode transmitir o que o pneu aceita
    if (largada) Tcap = Math.min(Tcap, Ttra * fSobe);
    var slipC = wMot - wRoda * rel;
    var travada = (rel > 0) && acopla > 0.97 && Math.abs(slipC) < 4;

    // ---------------- 5) PNEU TRASEIRO (curva de escorregamento com pico em 12%)
    // piso de 1 m/s: com o carro parado a roda girando JÁ produz força (largada/burnout)
    var sr = (wRoda * R - S.v) / Math.max(1.0, Math.abs(S.v));
    var asr = Math.abs(sr);
    // pico em 10% de escorregamento (pneu esportivo de rua: pico entre 0,08 e 0,12)
    var shape = asr < 0.10 ? (sr / 0.10)
                           : (sr < 0 ? -1 : 1) * (1 - 0.38 * Math.min(1, (asr - 0.10) / 0.5));
    var Fx = FzMax * shape;
    // TRANCO DE PARTIDA (medido: -5.216 N e a = -3,51 m/s² no 1º passo): com o carro parado,
    // 4 cm/s de roda para trás valiam 40% da força máxima do pneu por causa do piso de 1 m/s
    // no denominador do escorregamento. Pneu não empurra para trás enquanto o trem puxa.
    if (S.v < 0.5 && ped > 0.1 && freio < 0.1) Fx = Math.max(0, Fx);
    S.slip = clamp(sr, -1, 1);
    // POTÊNCIA DISSIPADA NO CONTACTO (W): Fx × velocidade de deslizamento ωR − v.
    // Era o buraco de 40% no balanço de energia: o motor entregava 1,15 MJ e só 0,69 MJ
    // viravam energia cinética — o resto queimava no pneu, e eu não contava.
    var Pdesl = Math.abs(Fx * (wRoda * R - S.v));
    S.Epneu += Pdesl * dt;

    // ---------------- 6) FREIO: frente resiste ao carro, traseira resiste à RODA
    // Repartição explícita (68/32) — é o que permite burnout: o freio traseiro não vence
    // o motor em 1ª, mas o dianteiro segura o carro.
    // capacidade de frenagem do carro: Ferrari 458 mede 100-0 km/h em 32,2 m => 1,22 g
    var FfreioTot = freio * (P.freioG || 1.22) * m * G;
    var FbFrente = Math.min(FfreioTot * P.freioFrente, mu * FzFrente);
    var FbTras = Math.min(FfreioTot * (1 - P.freioFrente), mu * FzTras);
    var TbrakeTras = FbTras * R;                             // resiste à RODA motriz

    // ---------------- 7) INTEGRAÇÃO
    // vento relativo: só a componente longitudinal empurra/segura (lateral fica para a fase 2)
    var ventoMs = (P.ventoKmh / 3.6) * Math.cos(P.ventoDir * Math.PI / 180);
    var vAr = S.v + ventoMs;                        // vento de frente soma, de cauda subtrai
    var Farr = 0.5 * rho * CAIXA.cdA * vAr * Math.abs(vAr);
    var Frol = S.v > 0.05 ? 0.015 * m * G * cosR : 0;
    var resist = Farr + Frol + FbFrente - Fgrav;    // Fgrav entra como resistência na subida
    S.Earr += (Farr + Frol) * Math.max(0, S.v) * dt;
    S.Efrei += (FbFrente * Math.max(0, S.v) + TbrakeTras * Math.abs(wRoda)) * dt;

    // ESTABILIDADE DO PNEU (achado da revisão de 18/11, medido no traço da largada):
    // o pneu é uma mola de escorregamento muito rígida — dFx/dv ≈ FzMax/0,10 ≈ 120.000 N por m/s.
    // Integrando explícito com a inércia SÓ da roda (J_RODA ≈ 2,5 kg·m²), o limite de estabilidade
    // é dt < 2·J/(k·R²) ≈ 0,37 ms, e o passo é 2 ms: 5x acima. Resultado medido: o escorregamento
    // oscilava 28% → −41% → 100% a cada 10 ms e a força média caía para metade (0-100 pior).
    // Correção: pneu IMPLÍCITO (Euler regressivo) no termo rígido. Incondicionalmente estável,
    // mesma física, sem custo perceptível.
    var vRef = Math.max(1.0, Math.abs(S.v));
    var kPneu = (Math.abs(sr) < 0.10) ? (FzMax / (0.10 * vRef)) : 0;   // N por (m/s) — trecho linear
    var dFdw = kPneu * R;                                              // N por (rad/s)

    if (rel === 0) {
      // NEUTRO: motor solto pela própria inércia, roda livre
      wMot += (Te / I_MOT) * dt;
      var d0 = (-Fx * R - TbrakeTras) / (J_RODA / dt + dFdw * R);
      wRoda = Math.max(0, wRoda + d0);
      Fx = Fx + dFdw * d0;
      S.Tc = 0;
    } else if (travada) {
      // ACOPLADA: um grau de liberdade — inércia do motor refletida na roda
      var Jef = J_RODA + I_MOT * rel * rel;
      var Twin = Te * rel * CAIXA.eff;
      S.Etrans += Te * rel * (1 - CAIXA.eff) * wRoda * dt;
      var d1 = (Twin - Fx * R - TbrakeTras) / (Jef / dt + dFdw * R);
      wRoda = Math.max(0, wRoda + d1);
      Fx = Fx + dFdw * d1;
      wMot = wRoda * rel;
      S.Tc = Te;
    } else {
      // ESCORREGANDO: duas massas ligadas pela embreagem
      var Tcl = clamp(slipC * CLUTCH_K, -Tcap, Tcap);
      S.Tc = Tcl;
      S.EdisEmb += Math.abs(Tcl * slipC) * dt;
      S.Etrans += Tcl * rel * (1 - CAIXA.eff) * wRoda * dt;
      wMot += ((Te - Tcl) / I_MOT) * dt;
      var d2 = (Tcl * rel * CAIXA.eff - Fx * R - TbrakeTras) / (J_RODA / dt + dFdw * R);
      wRoda = Math.max(0, wRoda + d2);
      Fx = Fx + dFdw * d2;
    }
    S.travada = travada;
    S.w = wRoda; S.wMot = Math.max(0, wMot);
    S.raioModo = travada ? 'travada' : (rel===0?'neutro':'escorregando');

    // ---------------- 8) CARRO
    var aNova = (Fx - resist) / m;
    if (S.v <= 0.02 && aNova < 0) aNova = 0;
    S.v = Math.max(0, S.v + aNova * dt);
    S.a = aNova;
    S.x += S.v * dt;
    S.Fx = Fx; S.FzTras = FzTras; S.FzFrente = FzFrente;

    // ---------------- 9) ARFAGEM (1 GDL): mola + amortecedor do eixo traseiro
    var mSusp = m * 0.62;
    var k = P.mola * 1000 * 2;      // 2 molas no eixo
    var c = P.amort * 1000;
    var tarf = S.a * mSusp * P.hcg;
    var acc = (tarf - k * S.theta - c * S.dtheta) / (mSusp * P.hcg * P.hcg + 90);
    S.dtheta += acc * dt;
    S.theta += S.dtheta * dt;
    S.theta = clamp(S.theta, -0.10, 0.10);
    if (Math.abs(S.theta) >= 0.0995) S.dtheta *= 0.3;

    // ---------------- 9b) SUSPENSÃO 4 GDL (heave + pitch + massas não suspensas)
    funSusp(dt, R, rho);

    // ---------------- 10) PNEU ESQUENTA COM A ENERGIA QUE ELE DISSIPA
    // C = capacidade térmica da BANDA de rodagem (≈0,5 kg de borracha na superfície, não o
    // pneu inteiro de 13 kg — a superfície é o que ferve num burnout). Convecção cresce com
    // a velocidade do ar. Medido: 3 s de burnout a 9.000 rpm dão ~240 °C, como na vida real.
    var C_PNEU = 1800;                       // J/K
    var hConv = 5 + 2 * S.v;                 // W/K
    S.temp += ((Pdesl - hConv * (S.temp - 25)) / C_PNEU) * dt;
    S.temp = Math.max(25, S.temp);

    S.t += dt;
    S.rpmAlvo = Math.max(P.idle, S.wMot * 60 / TAU);
  }

  // =========================================================== BARRA DE CARREGAMENTO
  var cargas = { carro: { pct: 0, fase: 'carregando carro' }, motor: { pct: 0, fase: 'carregando motor' } };
  var falhouCarga = '';
  function atualizaCarga() {
    var el = document.getElementById('carga');
    var f = document.getElementById('carga-fill');
    var p = document.getElementById('carga-pct');
    var fa = document.getElementById('carga-fase');
    if (!el) return;
    var c = cargas.carro.pct < 100 ? cargas.carro : cargas.motor;
    var total = 0.45 * cargas.carro.pct + 0.55 * cargas.motor.pct;
    var pronto = cargas.carro.pct >= 100 && cargas.motor.pct >= 100;
    if (pronto) {
      if (!el.classList.contains('off')) {
        f.style.width = '100%'; p.textContent = '100%'; fa.textContent = 'pronto';
        setTimeout(function () { el.classList.add('off'); }, 700);
      }
      return;
    }
    // se uma das cargas falhou, a barra não pode ficar presa cobrindo a cena: mostra o motivo
    // e sai depois de 4 s (o motivo completo fica no diagnóstico do som).
    if (cargas.motor.pct >= 100 || cargas.carro.pct >= 100) {
      if (cargas.motor.pct >= 100 && cargas.carro.pct >= 100) return;
    }
    if (falhouCarga) {
      el.classList.remove('off');
      f.style.width = '100%'; p.textContent = '—'; fa.textContent = falhouCarga;
      setTimeout(function () { el.classList.add('off'); }, 4000);
      return;
    }
    el.classList.remove('off');
    f.style.width = total + '%';
    p.textContent = Math.round(total) + '%';
    fa.textContent = c.fase;
  }
  function setCarga(qual, pct, fase) {
    cargas[qual].pct = Math.max(cargas[qual].pct, pct);
    if (fase) cargas[qual].fase = fase;
    atualizaCarga();
  }

  // =========================================================== GEOMETRIA / CENA
  var T = window.THREE;
  var cena, camera, renderer, carro = null, rodas = [], chao = null, mundo = null, texturaChao = null,
    frente = null, blocosFrente = [], tremor = 0,
      postes = [], fumaca = null, pronto3d = false, aviso3d = '';

  function texturaAsfalto() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 512;
    var g = c.getContext('2d');
    g.fillStyle = '#14171b'; g.fillRect(0, 0, 512, 512);
    // granulado
    for (var i = 0; i < 5000; i++) {
      var v = 18 + Math.random() * 26;
      g.fillStyle = 'rgba(' + v + ',' + (v + 2) + ',' + (v + 5) + ',.9)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    // MARCAÇÕES fora do corpo do carro, senão a faixa "atravessa" as rodas:
    // borda de pista perto da câmera e tracejado mais atrás.
    g.fillStyle = 'rgba(232,228,218,.55)';
    g.fillRect(0, 452, 512, 5);          // borda contínua
    g.fillStyle = 'rgba(232,228,218,.45)';
    g.fillRect(0, 96, 200, 6);           // tracejado ao fundo
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 8;
    tex.repeat.set(8, 1);
    tex.needsUpdate = true;
    return tex;
  }

  function montaCena() {
    var cv = document.getElementById('pista3d');
    renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = T.sRGBEncoding !== undefined ? T.sRGBEncoding : renderer.outputEncoding;
    if (T.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
    }

    cena = new T.Scene();
    cena.background = new T.Color(0x0b0e12);
    cena.fog = new T.Fog(0x0b0e12, 18, 46);

    // CÂMERA ORTOGRÁFICA DE LADO (escolha do GPT, 17/11): tamanho projetado constante —
    // dá para ler arfagem, altura e transferência de carga sem a perspectiva enganar.
    atualizaCamera();

    cena.add(new T.HemisphereLight(0xcfd8e3, 0x1a1f26, 0.55));
    var d1 = new T.DirectionalLight(0xffffff, 0.85); d1.position.set(3, 6, 6); cena.add(d1);
    var d2 = new T.DirectionalLight(0x8fa8c4, 0.38); d2.position.set(-6, 3, 4); cena.add(d2);
    var d3 = new T.DirectionalLight(0xffffff, 0.22); d3.position.set(0, 2, -6); cena.add(d3);

    mundo = new T.Group(); cena.add(mundo);
    texturaChao = texturaAsfalto();
    var geo = new T.PlaneGeometry(240, 26);
    var mat = new T.MeshStandardMaterial({ map: texturaChao, color: 0x3a3f45, roughness: 0.92, metalness: 0.02 });
    chao = new T.Mesh(geo, mat);
    chao.rotation.x = -Math.PI / 2;
    chao.position.y = 0;
    mundo.add(chao);

    // postes de beira de pista: a leitura de velocidade vem deles, não de "borrar" o asfalto
    // CAMADA DE FRENTE (paralaxe): borda de pista entre a câmera e o carro. Ela corre MAIS
    // rápido que o asfalto — é isso que o cérebro usa para sentir velocidade.
    frente = new T.Group(); cena.add(frente);
    var gBloco = new T.BoxGeometry(1.8, 0.26, 0.40);
    var mBloco = new T.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.95 });
    var mBloco2 = new T.MeshStandardMaterial({ color: 0x8d959d, roughness: 0.8 });
    for (var fb = 0; fb < 90; fb++) {
      var bl = new T.Mesh(gBloco, fb % 3 === 0 ? mBloco2 : mBloco);
      bl.position.set(-90 + fb * 2.1, 0.13, 5.4);      // z alto = perto da câmera
      frente.add(bl); blocosFrente.push(bl);
    }

    var gPoste = new T.BoxGeometry(0.09, 0.55, 0.09);
    var mPoste = new T.MeshStandardMaterial({ color: 0x30363d, roughness: 0.85, metalness: 0.2 });
    for (var i = 0; i < 26; i++) {
      var p = new T.Mesh(gPoste, mPoste);
      p.position.set(-120 + i * 10, 0.28, -7.5);
      mundo.add(p); postes.push(p);
    }

    fumaca = criaFumaca();
    cena.add(fumaca.pontos);

    addEventListener('resize', function () {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      atualizaCamera();
    });
  }

  var raioX = false;
  function aplicaRaioX() {
    if (!carro) return;
    carro.traverse(function (o) {
      if (!o.isMesh) return;
      if (!o.userData.__raioX) o.userData.__raioX = { t: o.material.transparent, o: o.material.opacity, d: o.material.depthWrite };
      var g = o.userData.__raioX;
      if (raioX) { o.material.transparent = true; o.material.opacity = 0.20; o.material.depthWrite = false; }
      else { o.material.transparent = g.t; o.material.opacity = g.o; o.material.depthWrite = g.d; }
      o.material.needsUpdate = true;
    });
  }

  var zoomVel = 1;
  function atualizaCamera() {
    var W = window.innerWidth, H = window.innerHeight;
    // FECHA O CAMPO COM A VELOCIDADE: 12,5 m parado -> 10,8 m a 300 km/h. É o "zoom" que a
    // visão humana faz ao acelerar e um dos sinais mais fortes de velocidade.
    var alvo = 1 - Math.min(0.14, (S.v * 3.6) / 300 * 0.14);
    zoomVel += (alvo - zoomVel) * 0.05;
    var larguraVisivel = 12.5 * zoomVel;             // metros na horizontal
    var meia = larguraVisivel / 2;
    var alt = meia * (H / Math.max(1, W));
    if (!camera) {
      camera = new T.OrthographicCamera(-meia, meia, alt, -alt, 0.1, 80);
      camera.position.set(0, 2.1, 14);
      camera.lookAt(0, 0.75, 0);
    } else {
      camera.left = -meia; camera.right = meia; camera.top = alt; camera.bottom = -alt;
      camera.updateProjectionMatrix();
    }
  }

  // --------------------------------------------------------------- carro real
  // Ferrari 458 — ferrari-full.glb (1,7 MB), o MESMO arquivo que o app do jogo usa
  // (app.js:795). Escolhi o -full porque o -opt é malha única de 14 peças sem nome e SEM
  // roda separada (medido: rodas=0). Medidas do modelo: 2,26 × 1,24 × 4,53 m —
  // comprimento em Z, largura em X. Logo o eixo de giro da roda é X no espaço do MODELO.
  //
  // As 8 malhas de roda do modelo são ESCONDIDAS e as rodas passam a ser construídas em
  // código nas posições medidas do próprio modelo (o modelo é o gabarito, não o chute).
  function carregaCarro(url) {
    if (!window.THREE || !T.GLTFLoader) { aviso3d = 'GLTFLoader ausente'; return; }
    var loader = new T.GLTFLoader();
    if (T.DRACOLoader) {
      try { var dl = new T.DRACOLoader(); dl.setDecoderPath('/models/draco/'); loader.setDRACOLoader(dl); } catch (e) {}
    }
    loader.load(url, function (gltf) {
      setCarga('carro', 100, 'carro pronto');
      var raiz = gltf.scene;
      var bb = new T.Box3().setFromObject(raiz);
      var tam = new T.Vector3(); bb.getSize(tam);
      var comprimento = Math.max(tam.x, tam.z);

      // ---- RODAS: clusterizadas no espaço do MODELO (raiz ainda com matriz identidade)
      var cl = { FL: null, FR: null, RL: null, RR: null }, RodaR = 0, escondidas = 0;
      raiz.traverse(function (o) {
        if (!o.isMesh) return;
        var nm = (((o.material && o.material.name) || '') + ' ' + (o.name || '')).toLowerCase();
        if (!/tyre|tire|pneu|wheel/.test(nm)) return;
        var b = new T.Box3().setFromObject(o);
        if (!isFinite(b.min.x)) return;
        var c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3());
        var rad = Math.max(sz.y, sz.z, sz.x) * 0.5;
        if (rad < 0.12 || rad > 0.60) return;
        var k = (c.z >= 0 ? 'F' : 'R') + (c.x >= 0 ? 'L' : 'R');
        if (!cl[k]) cl[k] = { x: 0, y: 0, z: 0, n: 0 };
        cl[k].x += c.x; cl[k].y += c.y; cl[k].z += c.z; cl[k].n++;
        RodaR = Math.max(RodaR, Math.max(sz.y, sz.z) * 0.5);
        o.visible = false; escondidas++;
      });
      if (!RodaR) RodaR = CAIXA.roda;

      // ---- orienta (comprimento em Z -> X), assenta no chão e centraliza
      var holder = new T.Group();
      holder.add(raiz);
      if (tam.z > tam.x) holder.rotation.y = -Math.PI / 2;
      holder.updateMatrixWorld(true);
      var bb2 = new T.Box3().setFromObject(holder);
      var centro = new T.Vector3(); bb2.getCenter(centro);
      holder.position.set(-centro.x, -bb2.min.y, -centro.z);

      carro = new T.Group();
      carro.add(holder);
      cena.add(carro);

      // ---- RODAS CONSTRUÍDAS: pneu + aro + 5 raios + cubo, eixo X (largura do carro)
      var matPneu = new T.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.03, roughness: 0.97 });
      var matAro  = new T.MeshStandardMaterial({ color: 0x8b939b, metalness: 0.85, roughness: 0.35 });
      var matRaio = new T.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.80, roughness: 0.38 });
      var matFundo = new T.MeshStandardMaterial({ color: 0x0d0f12, metalness: 0.30, roughness: 0.90 });
      var matCubo = new T.MeshStandardMaterial({ color: 0x2a2f34, metalness: 0.85, roughness: 0.50 });
      var larg = 0.20, r = RodaR;
      ['FL', 'FR', 'RL', 'RR'].forEach(function (k) {
        var q = cl[k], x, y, z;
        if (q && q.n) { x = q.x / q.n; y = q.y / q.n; z = q.z / q.n; }
        else {
          x = (k[1] === 'L' ? 0.78 : -0.78);
          y = r;
          z = (k[0] === 'F' ? tam.z * 0.31 : -tam.z * 0.31);
        }
        var wg = new T.Group();
        wg.position.set(x, y, z);
        var pneu = new T.Mesh(new T.CylinderGeometry(r, r, larg, 40, 1), matPneu);
        pneu.rotation.z = Math.PI / 2; wg.add(pneu);                    // eixo -> X
        // SULCOS: 20 anéis finos em volta da banda — é o que faz a roda PARECER girar
        var matSulco = new T.MeshStandardMaterial({ color: 0x2b2e33, roughness: 1.0, metalness: 0 });
        for (var q2 = 0; q2 < 20; q2++) {
          var sulco = new T.Mesh(new T.BoxGeometry(larg * 1.02, r * 0.10, r * 0.06), matSulco);
          var ang2 = (q2 / 20) * Math.PI * 2;
          sulco.position.set(0, Math.cos(ang2) * (r * 0.94), Math.sin(ang2) * (r * 0.94));
          sulco.rotation.x = -ang2;
          wg.add(sulco);
        }
        var fundo = new T.Mesh(new T.CylinderGeometry(r * 0.70, r * 0.70, larg * 0.90, 20, 1), matFundo);
        fundo.rotation.z = Math.PI / 2; wg.add(fundo);
        var aro = new T.Mesh(new T.TorusGeometry(r * 0.68, r * 0.06, 8, 26), matAro);
        aro.rotation.y = Math.PI / 2; wg.add(aro);                      // aro no plano YZ
        for (var i = 0; i < 5; i++) {
          var raio = new T.Mesh(new T.BoxGeometry(larg * 0.55, r * 1.70, r * 0.12), matRaio);
          raio.rotation.x = (i / 5) * Math.PI * 2;                      // raia no plano YZ
          wg.add(raio);
        }
        var cubo = new T.Mesh(new T.CylinderGeometry(r * 0.14, r * 0.14, larg * 0.95, 12), matCubo);
        cubo.rotation.z = Math.PI / 2; wg.add(cubo);
        raiz.add(wg);                      // herda a orientação do modelo (nada de dupla rotação)
        rodas.push({ pivo: wg, raio: r, nome: k });
      });

      if (window.__lab) window.__lab.rodasInfo = rodas.map(function (w) {
        return { nome: w.nome, raio: +w.raio.toFixed(3),
                 x: +w.pivo.position.x.toFixed(2), y: +w.pivo.position.y.toFixed(2),
                 z: +w.pivo.position.z.toFixed(2) };
      });
      pronto3d = true;
      aviso3d = 'carro: ' + url.split('/').pop() + ' · ' + num(comprimento, 2) + ' m · raio medido ' +
                num(RodaR, 3) + ' m · rodas do modelo escondidas: ' + escondidas +
                ' · rodas construídas: ' + rodas.length;
      if (window.__lab) { window.__lab.rodas = rodas.length; window.__lab.estado3dTexto = aviso3d; }
    }, function (ev) {
      if (ev && ev.total) setCarga('carro', Math.min(99, 100 * ev.loaded / ev.total), 'carregando carro');
    }, function (e) {
      aviso3d = 'GLB falhou: ' + (e && e.message ? e.message : e);
      if (window.__lab) window.__lab.estado3dTexto = aviso3d;
    });
  }

  // --------------------------------------------------------------- fumaça
  function criaFumaca() {
    var N = 220;
    var geo = new T.BufferGeometry();
    var pos = new Float32Array(N * 3);
    var geo2 = new T.BufferGeometry();
    geo2.setAttribute('position', new T.BufferAttribute(pos, 3));
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    var tex = new T.CanvasTexture(c);
    // sizeAttenuation TEM DE SER FALSE: com câmera ORTOGRÁFICA o scale do shader de pontos é
    // 0 e a fumaça some (medido: 102 partículas vivas e nenhuma na tela). Sem atenuação o
    // tamanho é em pixels, que é o que a vista lateral quer.
    var mat = new T.PointsMaterial({ size: 26, map: tex, transparent: true, depthWrite: false,
                                     opacity: 0.62, color: 0xf2f0ec, sizeAttenuation: false });
    var pts = new T.Points(geo2, mat);
    pts.frustumCulled = false;
    var P2 = [];
    function arr0() { return geo2.attributes.position.array; }
    for (var i = 0; i < N; i++) P2.push({ vivo: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, vida: 1 });
    var acc = 0;
    return {
      pontos: pts,
      vivos: function () { var n = 0; for (var i = 0; i < N; i++) if (P2[i].vivo) n++; return n; },
      pos: function () { return Array.prototype.slice.call(arr0(), 0, 9); },
      limpa: function () { P2.forEach(function (p) { p.vivo = 0; p.t = 0; }); },
      atualiza: function (dt, slip, v) {
        var taxa = Math.abs(slip) * 90 + (v > 0.5 ? Math.abs(slip) * 40 : 0);
        acc += taxa * dt;
        var n = Math.floor(acc); acc -= n;
        for (var k = 0; k < n; k++) {
          var p = P2.find(function (q) { return !q.vivo; });
          if (!p) break;
          p.vivo = 1; p.t = 0; p.vida = 0.7 + Math.random() * 0.5;
          p.x = -1.15 + (Math.random() - 0.5) * 0.22;
          p.y = 0.12 + Math.random() * 0.10;
          p.vx = -1.1 - Math.random() * 1.4; p.vy = 0.18 + Math.random() * 0.35;
        }
        var arr = geo2.attributes.position.array;
        for (var j = 0; j < N; j++) {
          var q = P2[j];
          if (q.vivo) {
            q.t += dt;
            q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= 0.985; q.vx *= 0.99;
            if (q.t > q.vida) q.vivo = 0;
          }
          arr[j * 3] = q.x; arr[j * 3 + 1] = q.y; arr[j * 3 + 2] = 0.1;
          if (!q.vivo) { arr[j * 3 + 1] = -50; }
        }
        geo2.attributes.position.needsUpdate = true;
      }
    };
  }

  // --------------------------------------------------------------- desenho do quadro
  var rodaAng = 0;
  function desenha(dt) {
    if (!renderer) return;
    atualizaCamera();
    // chão rola pela DISTÂNCIA INTEGRADA (x mod período), não por velocidade visual
    if (texturaChao) texturaChao.offset.x = (S.x / 20) % 1;
    // PARALAXE: fundo (postes) 1,0x · asfalto 1,0x · frente 1,9x. Cada camada move pela
    // MESMA distância física integrada, só com fator de profundidade — nada de velocidade solta.
    for (var fb2 = 0; fb2 < blocosFrente.length; fb2++) {
      var b2 = blocosFrente[fb2];
      var base2 = -90 + fb2 * 2.1;
      b2.position.x = ((base2 - S.x * 1.9) % 189 + 283.5) % 189 - 94.5;
    }
    // TREMOR DE CÂMERA: cresce com a velocidade e com o escorregamento do pneu
    var amp = Math.min(0.045, (S.v / 320) * 0.05) + Math.min(0.03, Math.abs(S.slip) * 0.04);
    tremor += 0.55 + S.v * 0.02;
    if (camera) {
      camera.position.y = 2.1 + Math.sin(tremor * 13.1) * amp + Math.sin(tremor * 41.7) * amp * 0.4;
      camera.position.z = 14 + Math.sin(tremor * 7.3) * amp * 0.6;
    }
    for (var i = 0; i < postes.length; i++) {
      var p = postes[i];
      var base = -120 + i * 10;
      p.position.x = ((base - S.x) % 260 + 390) % 260 - 130;
    }
    if (carro) {
      // ARFAGEM: theta > 0 = nariz para cima (acelerando). O sinal estava invertido: com
      // rotation.z = −theta a traseira SUBIA na aceleração (defeito apontado pelo dono).
      // Roda traseira em x = −1,15: +1,15·sin(theta) mantém o pneu de trás no chão.
      var thR = Math.atan(P.rampaPct / 100);
      if (mundo) mundo.rotation.z = thR;                    // a pista inclina; o carro sobe com ela
      var mostrar = S.phi || 0;                             // arfagem do corpo (4 GDL)
      carro.rotation.z = thR + mostrar;
      carro.position.y = 1.15 * Math.sin(mostrar) + (SUS.zs || 0) * 3.0;
    }
    // roda: ângulo integrado de w (burnout gira a roda com o carro parado)
    rodaAng -= S.w * dt;
    for (var k = 0; k < rodas.length; k++) rodas[k].pivo.rotation.x = rodaAng;
    if (fumaca) { fumaca.atualiza(dt, S.slip, S.v); if (window.__lab) window.__lab.fumaca = fumaca.vivos(); }
    renderer.render(cena, camera);
  }

  // =========================================================== SOM (engine_sim)
  var som = { pronto: false, ligado: false, erro: '', ultimo: 0, modo: '—' };
  // ?carro= permite comparar motor/escape no lab (som 100% editável): ferrari, ferrari_seco,
  // ferrari_sport, ferrari_race, ferrari_esp, corvette. Sem o parâmetro, o de sempre.
  // ESCOPO: fica no nível do módulo — declarada dentro de ligaSom() virava ReferenceError em
  // inicia() (medido: 'CARRO_LAB is not defined' ao ligar o som pelo botão).
  var CARRO_LAB = (function () { try { var q = new URLSearchParams(location.search).get('carro'); return q || 'ferrari'; } catch (e) { return 'ferrari'; } })();
  // ?som=banco usa o engine_sim PRÉ-RENDERIZADO (grade giro × carga) em vez do gerador ao vivo.
  // Motivo medido: ao vivo o engine_sim gasta 21,88 ms por bloco de 11,61 ms no aparelho do dono
  // (1,88x o orçamento, 1.423 fomes) e o som picota. No banco a CPU é ~0.
  var MODO_SOM = (function () { try { return new URLSearchParams(location.search).get('som') || 'engine_sim'; } catch (e) { return 'engine_sim'; } })();
  var ctxBanco = null;
  function ligaSomBanco() {
    if (!window.BancoLab) { som.erro = 'BancoLab não carregou (som-banco.js)'; som.modo = 'falhou'; return; }
    try { ctxBanco = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { som.erro = 'sem AudioContext: ' + e; som.modo = 'falhou'; return; }
    if (ctxBanco.state === 'suspended') ctxBanco.resume();
    som.modo = 'banco carregando…';
    BancoLab.carrega('/_lab-inercia/banco/').then(function (r) {
      BancoLab.liga(ctxBanco, null);
      som.pronto = true;
      som.modo = 'banco engine_sim · ' + (r.bytes / 1e6).toFixed(1) + ' MB · ' + r.cellas + ' células';
    }).catch(function (e) {
      som.erro = String(e && e.message || e); som.modo = 'falhou: ' + som.erro; som.pronto = false;
    });
  }
  function ligaSom() {
    if (MODO_SOM === 'banco') { som.ligado = true; return ligaSomBanco(); }
    if (!window.MotorLab) { som.erro = 'MotorLab não carregou (motor_main2.js)'; return; }
    som.ligado = true;
    // boot() pode falhar. NÃO existe plano B sintético (regra do dono): se o engine_sim não
    // subir, o motivo fica em som.erro e aparece na tela — nada toca no lugar dele.
    try { MotorLab.boot(CARRO_LAB); } catch (e) { som.erro = String(e); }
    try {
      MotorLab.ligaAudio(null).then(function () { som.pronto = true; })
                             .catch(function (e) { som.erro = String(e); });
    } catch (e) { som.erro = String(e); }
  }
  function tocaSom(agora) {
    if (MODO_SOM === 'banco') {                    // banco pré-renderizado: só escolhe a célula
      if (!window.BancoLab) { som.erro = 'BancoLab não carregou'; return; }
      var eb = BancoLab.estado();
      if (eb.ligado) BancoLab.tick(S.rpmAlvo, clamp(ent.pedal, 0, 1));
      som.pronto = eb.ligado;
      if (eb.erro) som.modo = 'falhou: ' + eb.erro;
      else if (eb.ligado) som.modo = 'banco engine_sim';
      return;
    }
    if (!window.MotorLab) return;
    if (agora - som.ultimo < 16) return;         // ~60 Hz: o sintético precisa disso para não travar
    som.ultimo = agora;
    // AMBIENTE RUA: o motor recebe o pedal e a CARGA do trem (torque que o conjunto
    // embreagem/câmbio/pneu/piso tira dele). Em ponto morto a carga é ~0 e o motor sobe solto.
    MotorLab.tick({ rpm: S.rpmAlvo, pedal: clamp(ent.pedal, 0, 1),
                    carga: S.travada ? Math.abs(S.Tc || 0) : 0,
                    limite: P.redline, quebrado: S.cortou });
    var e = MotorLab.estado ? MotorLab.estado() : null;
    if (e) { som.modo = e.modo || '—'; som.pronto = !!e.pronto || e.modo === 'sintético'; }
  }

  // =========================================================== HUD (adaptador)
  var hudOk = false;
  function ligaHud() {
    if (!window.HUD || !window.HUD.monta) return false;
    window.__LAB_HUD = true;
    HUD.monta(document.body);
    hudOk = true;
    return true;
  }
  function modoTexto() {
    return P.modo === 'auto' ? 'CÂMBIO AUTOMÁTICO'
         : P.modo === 'dct' ? 'BORBOLETA (DCT)'
         : 'MANUAL COM EMBREAGEM';
  }
  // COMPENSAÇÃO VISUAL (o que todo jogo de corrida tem): o som sai do falante depois de
  // (buffer + latência do aparelho). Em vez de fingir que o som chegou antes, o HUD pode
  // mostrar o giro de X ms ATRÁS — aí ponteiro e som coincidem no ouvido do jogador.
  // Física e log NÃO são tocados: isso é só o que a tela desenha.
  var atrasoVisualMs = 0, filaHud = [];
  function setAtrasoVisual(ms) { atrasoVisualMs = Math.max(0, Math.min(2000, ms || 0)); filaHud.length = 0; return atrasoVisualMs; }
  function pintaHud(agora) {
    if (!hudOk) return;
    var rpm = S.wMot * 60 / TAU;
    // AMBIENTE RUA: o ponteiro mostra o giro do MOTOR de verdade (engine_sim). É ele que gera o
    // som, então ponteiro e som passam a coincidir — era essa a discordância que o dono via.
    var rpmMotor = (window.MotorLab && MotorLab.estado) ? MotorLab.estado().rpmSim : 0;
    if (rpmMotor && rpmMotor > 60) rpm = rpmMotor;
    var tela = { rpm: rpm, v: S.v, x: S.x, tempo: S.t, marcha: S.marcha };
    if (atrasoVisualMs > 0) {
      filaHud.push({ t: agora, d: tela });
      while (filaHud.length > 3 && (agora - filaHud[0].t) > atrasoVisualMs + 100) filaHud.shift();
      var alvo = agora - atrasoVisualMs, esc = tela;
      for (var i = filaHud.length - 1; i >= 0; i--) { if (filaHud[i].t <= alvo) { esc = filaHud[i].d; break; } }
      tela = esc;
    } else if (filaHud.length) filaHud.length = 0;
    rpm = tela.rpm;
    HUD.desenha({
      carro: {
        rpmVisor: rpm, rpm: rpm, marcha: tela.marcha, v: tela.v, x: tela.x, temp: S.temp,
        nitroKg: S.nitro, nitro: S.nitroOn, pedal: clamp(ent.pedal, 0, 1),
        freio: clamp(ent.freio, 0, 1), cortou: S.cortou
      },
      cfg: { redline: P.redline, marchas: CAIXA.marchas, nitroKg: P.nitroKg },
      distancia: Math.round(tela.x),
      kmhMax: 320,
      tempo: tela.tempo,
      reacao: null,
      plano: modoTexto() + (S.nitroOn ? ' · NITRO' : '')
    }, agora);
  }

  // =========================================================== CÂMBIO (3 modos)
  var trocaT = 0;
  function pontoTroca() {
    // giro onde a força na roda da marcha SEGUINTE passa a ser maior que a da atual —
    // o ponto de troca é a RAIZ do cruzamento, não o máximo da diferença (medido: com o
    // máximo da diferença a troca caía cedo e o carro perdia 4 s no 0-100).
    if (S.marcha < 1 || S.marcha >= CAIXA.marchas.length) return P.redline * 0.985;
    var m = CAIXA.marchas;
    var atual = m[S.marcha - 1], seg = m[S.marcha];
    for (var rpm = P.idle; rpm <= P.redline; rpm += 50) {
      var f1 = torqueCurva(rpm) * atual;
      var f2 = torqueCurva(rpm * seg / atual) * seg;
      if (f2 >= f1) return rpm;
    }
    return P.redline * 0.985;
  }
  function sobe() {
    if (S.marcha >= CAIXA.marchas.length) return;
    if (P.modo === 'manual' && ent.embreagem < 0.75) { pisca('PISE A EMBREAGEM (SHIFT) PARA TROCAR'); return; }
    if (S.emTroca > 0) return;
    if (S.t - trocaT < 0.12) return;                 // tempo morto: sem troca repetida no mesmo quadro
    S.marcha++; S.emTroca = P.modo === 'dct' ? 0.045 : 0.12; trocaT = S.t;
    mensagem('MARCHA ' + S.marcha, 'info', 700);
  }
  function desce() {
    if (S.marcha <= 1) { if (S.marcha === 1) neutro(); return; }   // Q na 1ª = N (borboleta também)
    if (P.modo === 'manual' && ent.embreagem < 0.75) { pisca('PISE A EMBREAGEM (SHIFT) PARA TROCAR'); return; }
    if (S.emTroca > 0) return;
    if (S.t - trocaT < 0.12) return;
    var alvo = S.marcha - 1;
    var rpmNovo = rpmNaMarcha(alvo);
    if (rpmNovo > P.redline + 120) { pisca('REDUÇÃO RECUSADA: PASSARIA DO CORTE'); return; }
    S.marcha = alvo; S.emTroca = P.modo === 'dct' ? 0.045 : 0.12; trocaT = S.t;
    mensagem('MARCHA ' + S.marcha, 'info', 700);
  }
  function neutro() { S.marcha = 0; S.emTroca = 0; mensagem('NEUTRO', 'info', 700); }

  // Gatilho de troca: velocidade do carro (correto com pneu patinando) E, quando a embreagem
  // está travada, o giro do motor — senão o carro fica pendurado no corte esperando o pneu.
  function trocaPedeSubir() {
    if (S.marcha < 1) return false;
    var r = rpmNaMarcha(S.marcha);
    if (S.travada) r = Math.max(r, S.wMot * 60 / TAU);
    return r > pontoTroca();
  }

  function cambioAuto() {
    if (P.modo !== 'auto' || S.emTroca > 0) return;
    if (S.t - trocaT < 0.15) return;
    if (S.marcha === 0) { if (ent.pedal > 0.05) S.marcha = 1; return; }
    var cheio = ent.pedal > 0.9;
    var alvo = cheio ? P.redline * 0.985 : pontoTroca();
    if (trocaPedeSubir() && S.marcha < CAIXA.marchas.length) {
      S.marcha++; S.emTroca = 0.09; trocaT = S.t;
    } else if (rpmNaMarcha(S.marcha) < 1500 && S.marcha > 1) {
      S.marcha--; S.emTroca = 0.09; trocaT = S.t;
    }
  }

  // =========================================================== MENSAGENS / AVISOS
  function mensagem(txt, tipo, ms) {
    if (hudOk) HUD.mensagem(txt, tipo, ms);
    aviso(txt);
  }
  function pisca(txt) { mensagem(txt, 'aviso', 1600); }
  function aviso(txt) {
    var el = document.getElementById('lab-aviso');
    if (el) { el.textContent = txt; el.style.opacity = 1; }
  }

  // =========================================================== LOOP
  var FIXO = 0.002, acumulado = 0, ultimo = 0, telemetria = [], telemetriaOn = true;
  function laco(ts) {
    if (!ultimo) ultimo = ts;
    // O dono joga a 7 fps (medido no print dele). Com teto de 50 ms por quadro o simulador
    // rodava em câmera lenta (0,588 s de simulação em 2,5 s de relógio). Agora: até 200 ms
    // por quadro e 110 passos — abaixo de 5 fps ainda desacelera, mas nunca congela.
    var dtReal = Math.min(0.20, (ts - ultimo) / 1000);
    ultimo = ts;

    cambioAuto();
    acumulado += dtReal;
    var passos = 0;
    while (acumulado >= FIXO && passos < 110) { passo(FIXO); acumulado -= FIXO; passos++; }
    if (passos >= 110) acumulado = 0;

    desenha(dtReal);
    pintaHud(ts);
    tocaSom(ts);
    pintaLeituras();

    if (telemetriaOn) {
      telemetria.push({
        t: +S.t.toFixed(3), v: +S.v.toFixed(3), w: +S.w.toFixed(2), rpm: Math.round(S.wMot * 60 / TAU),
        marcha: S.marcha, pedal: +ent.pedal.toFixed(2), freio: +ent.freio.toFixed(2),
        a: +S.a.toFixed(2), slip: +S.slip.toFixed(3), temp: +S.temp.toFixed(1),
        Fx: Math.round(S.Fx), theta: +S.theta.toFixed(4), nitro: +S.nitro.toFixed(2),
        phi: +((S.phi || 0) * 57.3).toFixed(3), zs: +(SUS.zs || 0).toFixed(4),
        cursoF: +(SUS.cursoF * 1000).toFixed(2), cursoR: +(SUS.cursoR * 1000).toFixed(2),
        FtF: Math.round(SUS.Ftf || 0), FtR: Math.round(SUS.Ftr || 0),
        contF: SUS.contF, contR: SUS.contR, rho: +(S.rho || 1.225).toFixed(3)
      });
      if (telemetria.length > 900) telemetria.shift();
    }
    requestAnimationFrame(laco);
  }

  function pintaLeituras() {
    var q = function (id) { return document.getElementById(id); };
    var e;
    if ((e = q('r_v'))) e.innerHTML = Math.round(S.v * 3.6) + '<span class="unid">km/h</span>';
    if ((e = q('r_rpm'))) e.innerHTML = Math.round(S.wMot * 60 / TAU) + '<span class="unid">rpm do motor</span>';
    if ((e = q('r_a'))) e.innerHTML = S.a.toFixed(2) + '<span class="unid">m/s²</span>';
    if ((e = q('r_th'))) e.innerHTML = (S.theta * 180 / Math.PI).toFixed(1) + '<span class="unid">graus de arfagem</span>';
    if ((e = q('r_slip'))) e.textContent = Math.round(Math.abs(S.slip) * 100) + ' %';
    if ((e = q('r_temp'))) e.textContent = Math.round(S.temp) + ' °C';
    if ((e = q('r_te'))) e.textContent = Math.round(S.Te) + ' N·m';
    if ((e = q('r_tc'))) e.textContent = Math.round(S.Tc) + ' N·m no eixo';
    if ((e = q('r_emb'))) e.textContent = S.travada ? 'travada' : 'escorregando';
    if ((e = q('r_nitro'))) e.textContent = S.nitro.toFixed(2) + ' kg';
    if ((e = q('r_comb'))) e.textContent = S.fuelL.toFixed(1) + ' L';
    if ((e = q('r_pot'))) e.textContent = Math.round(P.cv) + ' cv / ' + Math.round((S.Te * S.wMot) / 735.5) + ' cv agora';
    if ((e = q('r_rpmalvo'))) e.textContent = Math.round(S.rpmAlvo) + ' rpm';
    if ((e = q('r_som'))) e.textContent = som.modo !== '—' ? som.modo : (som.ligado ? 'subindo…' : 'off');
    if ((e = q('r_modo'))) e.textContent = (window.MotorLab && MotorLab.estado) ? (MotorLab.estado().nome || MotorLab.estado().modo || '—') : '—';
    if ((e = q('r_fps'))) e.textContent = fpsMed + ' fps';
    // painel de SOM: atualiza a leitura a cada ~0,5 s (sem custo no laço de 60 fps)
    var _agr = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (window.SomLab && SomLab.leitura && _agr - (window.__somUlt || 0) > 500) { window.__somUlt = _agr; try { SomLab.leitura(); } catch (e2) {} }
    // SINAL DE SAÚDE DO ÁUDIO: fila do worklet, latencia real e quantas vezes o buffer furou.
    // Se 'fomes' sobe, a maquina nao esta sustentando o motor em tempo real (o numero prova).
    if ((e = q('r_fila'))) { var _m = (window.MotorLab && MotorLab.estado) ? MotorLab.estado() : null;
      e.textContent = _m ? (_m.queued + ' · ' + _m.latenciaMs + ' ms · ' + (_m.underruns || 0)) : '—'; }
    // mesma leitura na tela (o painel lateral nao abre em janela pequena)
    if ((e = q('som-saude'))) { var _mm = (window.MotorLab && MotorLab.estado) ? MotorLab.estado() : null;
      if (_mm && _mm.modo === 'engine_sim') {
        e.textContent = 'som · fila ' + _mm.queued + ' · ' + _mm.latenciaMs + ' ms · fomes ' + (_mm.underruns || 0) +
          ' · saída ' + (_mm.saidaLatenciaMs || 0) + ' ms';
        e.className = (_mm.underruns || 0) > 20 ? 'alerta' : '';
      } else { e.textContent = _mm && _mm.falhou ? 'som FALHOU' : 'som off'; e.className = _mm && _mm.falhou ? 'alerta' : ''; } }
    if ((e = q('r_rho'))) e.textContent = (S.rho || 1.225).toFixed(3) + ' kg/m³';
    if ((e = q('r_fz'))) e.textContent = Math.round(S.FzTras || 0) + ' / ' + Math.round(S.FzFrente || 0) + ' N';
    if ((e = q('r_susp'))) e.textContent = Math.round(SUS.cursoF * 1000) + ' / ' + Math.round(SUS.cursoR * 1000) + ' mm';
    if ((e = q('r_carga'))) e.textContent = Math.round(SUS.Ftf / 1000) + ' / ' + Math.round(SUS.Ftr / 1000) + ' kN';
    if ((e = q('r_contato'))) e.textContent = (SUS.contF && SUS.contR) ? '2 rodas' : (SUS.contF || SUS.contR ? '1 roda no ar' : '2 no ar');
    if ((e = q('r_phi'))) e.textContent = ((S.phi || 0) * 57.3).toFixed(2) + '°';
    if ((e = q('r_fimcurso'))) e.textContent = SUS.fimCursoF + ' / ' + SUS.fimCursoR;
  }

  // =========================================================== MEDIÇÃO (a razão do lab)
  // Roda as provas com os sliders COMO ESTÃO, em passo fixo, sem depender do fps e sem
  // tocar no estado ao vivo: tira cópia do estado, mede, devolve o estado.
  function medeTudo() {
    var copiaS = JSON.parse(JSON.stringify(S)), k;      // cópia real: medir não pode mexer no carro
    var copiaE = { pedal: ent.pedal, freio: ent.freio, embreagem: ent.embreagem, nitro: ent.nitro };
    var copiaTroca = trocaT, copiaModo = P.modo, copiaTc = P.tc;

    function zera(modo) {
      reset();                 // reset zera trocaT e solta os pedais (bug medido antes)
      P.modo = modo || 'dct';
    }
    function sobeNoPonto() {
      if (S.emTroca <= 0 && S.marcha < CAIXA.marchas.length && trocaPedeSubir()) sobe();
    }
    function ate(kmh) {
      zera('dct'); ent.pedal = 1;
      for (var i = 0; i < 400000; i++) {
        passo(0.002); sobeNoPonto();
        if (S.v * 3.6 >= kmh) return { t: +S.t.toFixed(2), marcha: S.marcha,
                                       rpm: Math.round(S.wMot * 60 / TAU) };
      }
      return { t: null, kmh: +(S.v * 3.6).toFixed(1) };
    }
    var r = {};
    r['0-100 km/h'] = ate(100);
    r['0-200 km/h'] = ate(200);
    // 400 m
    zera('dct'); ent.pedal = 1;
    for (var i2 = 0; i2 < 400000; i2++) {
      passo(0.002); sobeNoPonto();
      if (S.x >= 402) { r['400 m'] = { t: +S.t.toFixed(2), kmh: +(S.v * 3.6).toFixed(1) }; break; }
    }
    // frenagem 120 -> 0
    zera('dct'); ent.pedal = 1;
    for (var i3 = 0; i3 < 400000; i3++) { passo(0.002); sobeNoPonto(); if (S.v * 3.6 >= 120) break; }
    var x0 = S.x, t0 = S.t;
    ent.pedal = 0; ent.freio = 1;
    for (var i4 = 0; i4 < 60000; i4++) { passo(0.002); if (S.v < 0.2) break; }
    r['freio 120-0'] = { t: +(S.t - t0).toFixed(2), m: +(S.x - x0).toFixed(1) };
    // top speed em 7ª (40 s de pedal — 100 s travavam a tela sem mudar o número)
    zera('dct'); ent.pedal = 1; P.tc = false;
    for (var i5 = 0; i5 < 20000; i5++) { passo(0.002); sobeNoPonto(); }
    r['vel. máx. (40 s)'] = { kmh: +(S.v * 3.6).toFixed(1), marcha: S.marcha,
                               rpm: Math.round(S.wMot * 60 / TAU) };
    P.tc = copiaTc;
    // burnout
    zera('dct'); S.marcha = 1; ent.freio = 1; ent.pedal = 1;
    for (var i6 = 0; i6 < 2500; i6++) passo(0.002);
    r['burnout (3 s)'] = { kmh: +(S.v * 3.6).toFixed(1), rpm: Math.round(S.wMot * 60 / TAU),
                           slip: +S.slip.toFixed(2), temp: Math.round(S.temp) };

    // devolve o estado ao vivo e o que era do usuário
    for (k in copiaS) { S[k] = copiaS[k]; }
    ent.pedal = copiaE.pedal; ent.freio = copiaE.freio; ent.embreagem = copiaE.embreagem;
    ent.nitro = copiaE.nitro; trocaT = copiaTroca; P.modo = copiaModo; P.tc = copiaTc;
    resultados = r;
    pintaResultados();
    return r;
  }

  var resultados = null;
  function pintaResultados() {
    var el = document.getElementById('lab-medidas');
    if (!el || !resultados) return;
    var linhas = '';
    var par = function (rot, val) {
      return '<div class="med-l"><span>' + rot + '</span><b>' + val + '</b></div>';
    };
    var t = resultados['0-100 km/h'] || {};
    linhas += par('0-100 km/h', t.t === null ? 'não chegou' : t.t + ' s · ' + t.marcha + 'ª');
    var t2 = resultados['0-200 km/h'] || {};
    linhas += par('0-200 km/h', t2.t === null ? 'não chegou' : t2.t + ' s');
    var q = resultados['400 m'] || {};
    linhas += par('400 m', q.t ? q.t + ' s · ' + q.kmh + ' km/h' : '—');
    var f = resultados['freio 120-0'] || {};
    linhas += par('freio 120-0', f.t ? f.m + ' m · ' + f.t + ' s' : '—');
    var vmax = resultados['vel. máx. (40 s)'] || {};
    linhas += par('vel. máx.', vmax.kmh ? vmax.kmh + ' km/h · ' + vmax.marcha + 'ª' : '—');
    var b = resultados['burnout (3 s)'] || {};
    linhas += par('burnout', b.rpm ? b.rpm + ' rpm · slip ' + Math.round(b.slip * 100) + '%' : '—');
    el.innerHTML = linhas;
  }

  function baixaLog() {
    if (!resultados) medeTudo();
    var log = {
      build: 'lab-inercia 18/11/2026 v3 — dinâmica calibrada no aparelho',
      quando: new Date().toISOString(),
      parametros: JSON.parse(JSON.stringify(P)),
      caixa: { marchas: CAIXA.marchas.slice(), final: CAIXA.final, roda: CAIXA.roda },
      medidas: resultados,
      estadoAtual: { v: S.v, kmh: S.v * 3.6, rpm: S.wMot * 60 / TAU, marcha: S.marcha,
                     theta: S.theta, slip: S.slip, temp: S.temp, fuelL: S.fuelL, nitro: S.nitro },
      aparelho: (function () {
        try { return (window.MotorLab && MotorLab.maquina) ? MotorLab.maquina() : null; } catch (e) { return String(e); }
      })(),
      som: (function () {
        try { return window.MotorLab ? MotorLab.estado() : null; } catch (e) { return String(e); }
      })(),
      cena3d: aviso3d,
      telemetria: telemetria.slice(-600)
    };
    var txt = JSON.stringify(log, null, 1);
    var a = document.createElement('a');
    a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(txt);
    a.download = 'lab-inercia-' + Date.now() + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    mensagem('LOG BAIXADO (' + Math.round(txt.length / 1024) + ' KB)', 'ok', 1500);
    return txt.length;
  }

  // =========================================================== CONTROLES
  var teclas = {};
  function instalaControles() {
    addEventListener('keydown', function (e) {
      if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
      teclas[e.code] = 1;
      if (e.code === 'Space') { e.preventDefault(); ent.pedal = 1; ligaSom(); }
      if (e.code === 'KeyB') { e.preventDefault(); ent.freio = 1; }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ent.embreagem = 1;
      if (e.code === 'ArrowUp' || e.code === 'KeyE') { e.preventDefault(); sobe(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyQ') { e.preventDefault(); desce(); }
      if (e.code === 'KeyN') { e.preventDefault(); ent.nitro = !ent.nitro; mensagem(ent.nitro ? 'NITRO ARMADO' : 'NITRO FORA', 'info', 700); }
      if (e.code === 'KeyR') { e.preventDefault(); reset(); mensagem('RESET', 'info', 700); }
      if (e.code === 'KeyM') { e.preventDefault(); ligaSom(); }
      if (e.code === 'KeyX') { e.preventDefault(); neutro(); }
      if (e.code === 'KeyV') { e.preventDefault(); raioX = !raioX; aplicaRaioX(); mensagem('RAIO-X ' + (raioX ? 'ligado' : 'desligado'), 'info', 900); }
      if (e.code === 'KeyH') { e.preventDefault(); var b = injetaPiso(-0.06, 1.4); mensagem('BURACO DE 6 cm em 25 m', 'aviso', 1400); }
      if (e.code === 'KeyJ') { e.preventDefault(); var r2 = injetaPiso(0.04, 1.2); mensagem('RESSALTO DE 4 cm em 25 m', 'aviso', 1400); }
    });
    addEventListener('keyup', function (e) {
      teclas[e.code] = 0;
      if (e.code === 'Space') ent.pedal = 0;
      if (e.code === 'KeyB') ent.freio = 0;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ent.embreagem = 0;
    });
    // perder foco solta tudo (tecla presa é o defeito clássico de sim no navegador)
    addEventListener('blur', function () {
      ent.pedal = 0; ent.freio = 0; ent.embreagem = 0; ent.nitro = false; teclas = {};
    });

    var btn = function (id, fn) { var el = document.getElementById(id); if (el) el.onclick = fn; };
    btn('bt-som', function () { ligaSom(); });
    btn('bt-largar', function () { reset(); ent.pedal = 1; ent.freio = 0; ligaSom(); });
    btn('bt-burnout', function () { reset(); ent.pedal = 1; ent.freio = 1; ligaSom(); S.marcha = 1; });
    btn('bt-freio', function () { ent.freio = ent.freio ? 0 : 1; });
    btn('bt-reset', function () { reset(); mensagem('RESET', 'info', 600); });
    btn('bt-medir', function () {
      mensagem('MEDINDO…', 'info', 900);
      setTimeout(function () {                       // deixa o aviso pintar antes do cálculo
        var r = medeTudo();
        var t1 = r['0-100 km/h'];
        mensagem('MEDIDO: 0-100 ' + (t1.t === null ? '—' : t1.t + ' s') + ' · 400 m ' +
                 ((r['400 m'] || {}).t || '—') + ' s', 'ok', 2500);
      }, 40);
    });
    btn('bt-log', function () { baixaLog(); });
    btn('bt-xray', function () { raioX = !raioX; aplicaRaioX(); mensagem('RAIO-X ' + (raioX ? 'ligado' : 'desligado'), 'info', 900); });
    btn('bt-buraco', function () { injetaPiso(-0.06, 1.4); mensagem('BURACO DE 6 cm em 25 m', 'aviso', 1400); });
    btn('bt-ressalto', function () { injetaPiso(0.04, 1.2); mensagem('RESSALTO DE 4 cm em 25 m', 'aviso', 1400); });
    btn('bt-diag', function () {
      var d = window.MotorLab && MotorLab.diag ? MotorLab.diag() : { erro: 'MotorLab ausente' };
      var txt = JSON.stringify(d, null, 1);
      if (console && console.log) console.log('DIAGNOSTICO SOM', d);
      aviso('SOM: ' + (d.modo || '?') + ' · pronto=' + d.pronto + ' · falha=' + (d.falhou || 'nenhuma').slice(0, 90));
      try {
        var a = document.createElement('a');
        a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(txt);
        a.download = 'diagnostico-som-' + Date.now() + '.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      } catch (e) {}
    });
    var modos = document.getElementById('modo');
    if (modos) modos.onchange = function () { P.modo = modos.value; S.emTroca = 0; };
  }

  // =========================================================== BOOT
  function inicia() {
    reset();
    try { montaCena(); } catch (e) { aviso3d = 'cena falhou: ' + e.message; }
    carregaCarro('/models/ferrari-full.glb');
    ligaHud();
    instalaControles();
    // PRÉ-BOOT do engine_sim: baixa e monta o WASM antes do dono clicar. O áudio continua
    // exigindo gesto (política do navegador), mas o primeiro clique já sai com som.
    if (window.MotorLab) {
      if (MotorLab.aoProgresso) MotorLab.aoProgresso(function (p) { setCarga('motor', p.pct || 0, p.fase); });
      setTimeout(function () {
        MotorLab.boot(CARRO_LAB).then(function () {
          if (MotorLab.pronto) {
            setCarga('motor', 100, 'motor pronto');
            // painel de SOM: monta depois do motor subir (precisa do MotorLab vivo)
            if (window.SomLab) { try { SomLab.monta(); } catch (e) { aviso('SOM: ' + e.message); } }
          }
          else { falhouCarga = 'motor não subiu — ver DIAGNÓSTICO'; atualizaCarga(); }
        }).catch(function () { falhouCarga = 'motor não subiu — ver DIAGNÓSTICO'; atualizaCarga(); });
      }, 600);
    }
    atualizaCarga();
    requestAnimationFrame(laco);

    window.__lab = {
      P: P, S: S, ent: ent, CAIXA: CAIXA,
      reset: reset, passo: passo, sobe: sobe, desce: desce, neutro: neutro,
      torqueCurva: torqueCurva, pontoTroca: pontoTroca, rpmNaMarcha: rpmNaMarcha, trocaPedeSubir: trocaPedeSubir,
      ligaSom: ligaSom, som: som, setAtrasoVisual: setAtrasoVisual, atrasoVisual: function () { return atrasoVisualMs; },
      // passo determinístico: mesma entrada, mesmo resultado (independe do fps)
      medir: function (n, dt, entrada) {
        dt = dt || 0.002;
        if (entrada) { ent.pedal = entrada.pedal || 0; ent.freio = entrada.freio || 0; ent.embreagem = entrada.embreagem || 0; }
        for (var i = 0; i < n; i++) { cambioAuto(); passo(dt); }
        return { v: S.v, kmh: S.v * 3.6, x: S.x, rpm: S.wMot * 60 / TAU, marcha: S.marcha,
                 a: S.a, slip: S.slip, theta: S.theta, temp: S.temp, t: S.t };
      },
      telemetria: function (n) { return telemetria.slice(-(n || 60)); },
      telemetriaOn: function (v) { telemetriaOn = !!v; },
      limpaTelemetria: function () { telemetria.length = 0; },
      medeTudo: medeTudo, baixaLog: baixaLog, resultados: function () { return resultados; },
      SUS: SUS, buraco: function () { return injetaPiso(-0.06, 1.4); },
      ressalto: function () { return injetaPiso(0.04, 1.2); },
      raioX: function (v) { raioX = (v === undefined) ? !raioX : !!v; aplicaRaioX(); return raioX; },
      zPiso: zPiso,
      // balanço de energia do estado atual (J): deve fechar com We_in - ΔKE
      energia: function () {
        var m = P.massa;
        var KE = 0.5 * m * S.v * S.v + 0.5 * J_RODA * S.w * S.w + 0.5 * I_MOT * S.wMot * S.wMot;
        var dKE = KE - (S.KE0 === null ? KE : S.KE0);
        var diss = S.EdisEmb + S.Earr + S.Efrei + S.Epneu + S.Etrans;
        return { We_in: +S.We_in.toFixed(1), dKE: +dKE.toFixed(1), diss: +diss.toFixed(1),
                 residuo: +(S.We_in - dKE - diss).toFixed(1),
                 emb: +S.EdisEmb.toFixed(1), pneu: +S.Epneu.toFixed(1), trans: +S.Etrans.toFixed(1),
                 relativo: +(Math.abs(S.We_in - dKE - diss) / Math.max(1, Math.abs(S.We_in))).toFixed(4) };
      },
      hud: function () { return { ok: hudOk, raiz: !!document.getElementById('hud') }; },
      estado3d: function () { return aviso3d; },
      quadro: function () { return { fps: fpsMed, rodas: rodas.length, pronto3d: pronto3d }; }
    };
  }

  var fpsMed = 0, frames = 0, tFps = 0;
  function medeFps(ts) {
    frames++;
    if (!tFps) tFps = ts;
    if (ts - tFps > 1000) { fpsMed = Math.round(frames * 1000 / (ts - tFps)); frames = 0; tFps = ts; }
    requestAnimationFrame(medeFps);
  }
  requestAnimationFrame(medeFps);

  return { inicia: inicia, P: P, S: S, ent: ent, CAIXA: CAIXA, SUS: SUS,
           buraco: function () { return injetaPiso(-0.06, 1.4); },
           ressalto: function () { return injetaPiso(0.04, 1.2); },
           raioX: function (v) { raioX = (v === undefined) ? !raioX : !!v; aplicaRaioX(); return raioX; },
           zPiso: zPiso,
           reset: reset, passo: passo, sobe: sobe, desce: desce, neutro: neutro,
           torqueCurva: torqueCurva, pontoTroca: pontoTroca, rpmNaMarcha: rpmNaMarcha, trocaPedeSubir: trocaPedeSubir, ligaSom: ligaSom };
})();
