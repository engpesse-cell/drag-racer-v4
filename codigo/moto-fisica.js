/* moto-fisica.js — trem de forca da moto: embreagem com capacidade limitada,
   cambio manual de 6, transferencia de peso e empinada por torque.
   Regra: dado manda, malha obedece. Nada aqui le tamanho de malha 3D.
   Testavel em Node (module.exports) e no navegador (window.MOTO_FIS). */
(function (root) {
  'use strict';

  var FICHA = {
    modelo: 'Suzuki GSX1300R Hayabusa (3a ger.)',
    tqNm: 149, tqRpm: 7000, potCv: 188, potRpm: 9700,
    corte: 11000, lenta: 1150,
    relacoes: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043],
    primaria: 1.596, finalDrive: 43 / 18,
    massaMoto: 264, massaPiloto: 80,
    entreEixos: 1.480,
    // Geometria de massa: CG a 0,74 m do eixo dianteiro e 0,60 m do chao — mas esse
    // 0,60 e' o CG da MOTO VAZIA. Quem empina e' o CONJUNTO: 264 kg a 0,58 m + 80 kg de
    // piloto sentado a 0,95 m = (264*0,58 + 80*0,95)/344 = 0,666 m. Com 0,60 o limiar
    // saia em 4.162 N e o fMotor maximo do 1a e' 3.372 N: a empinada era IMPOSSIVEL —
    // era por isso que nao subia de jeito nenhum. Medido em /tmp/varre3.js.
    xf: 0.74, h: 0.666,
    R: 0.3109,                 // raio do pneu traseiro 190/50ZR17
    mu: 1.35,                  // asfalto seco, pneu esportivo (bike real: 1,2-1,4)
    sPico: 0.12,               // escorregamento onde a aderencia e' maxima
    CdA: 0.36,                 // frente + piloto: bate 299 km/h com 188 cv
    rho: 1.2,
    rolamento: 0.018,
    I_motor: 0.10,             // inercia do virabrequim refletida (kg.m2)
    Tfric: 45,                 // atrito do motor (Nm no virabrequim): e' o MAXIMO que a
                               // embreagem pode frear a roda. Sem este teto, no corte a
                               // embreagem travava e a moto caia de 118 para 17 km/h.
    I_roda: 0.42,              // roda traseira + pneu
    TcapFator: 1.60,           // capacidade da embreagem = 1,6x o torque de pico
    EFF: 0.92,                 // rendimento cambio/corrente
    relax: 0.30,               // comprimento de relaxacao do pneu (m)
    // ---- suspensao (mola + amortecedor) ----
    // Garfo: 2 molas de 0,95 kgf/mm = 9,3 N/mm cada => 18.600 N/m no eixo.
    // Traseira: mola unica, taxa no eixo ~28.000 N/m (link progressivo).
    kF: 18600, kT: 28000,      // N/m
    cF: 1450, cT: 2500,        // N.s/m  (zeta ~0,25 = amortecido de rua esportiva)
    sagF: 0.030, sagT: 0.032,  // curso estatico com piloto (m)
    cursoF: 0.120, cursoT: 0.130,  // curso util medido no garfo/amortecedor
    freioG: 0.85,              // fracao do mu usada pelo freio (piloto nao trava tudo)
    // ---- empinada (23/11): geometria do piloto e limites do controle ----
    // cgPuxao: quanto o CG do CONJUNTO anda para tras quando o piloto joga o corpo em
    // cheio. 80 kg (piloto) x 0,25 m (quadril/ombro) / 344 kg = 0,058 m. E' medido, nao
    // escolhido: e' a unica coisa que o corpo faz — nao muda a forca do motor.
    cgPuxao: 0.058, cgPuxaoH: 0.020,
    // empinaMax: ONDE O APOIO SEGURA — 1,3963 rad = 80 graus (dono, 23/11: "pode deixar
    // o apoio la' nos 80 graus... e' justamente pra moto parar empinada e o jogador
    // tentar controlar a descida tambem"). Nao e' mola: e' parada mecanica (ver passo()).
    // empinaTombar: 1,62 rad = 92,8 graus — SO' vale com o apoio desligado
    // (MOTO4.apoio(false)), porque com apoio o angulo nunca passa de 80.
    empinaMax: 1.3963, empinaTombar: 1.62,
    pitchC: 350,               // N.m.s/rad de amortecimento no giro de arfagem (corpo +
                               // suspensao). Nao segura a moto: so' tira a velocidade de giro
    empinaK: 3000, empinaC: 60,  // ganhos do controle (rad/s2 por rad e por rad/s)
  };
  var G = 9.81;
  var FINAL_TOTAL = FICHA.primaria * FICHA.finalDrive;
  var RATIOS = FICHA.relacoes.map(function (r) { return r * FINAL_TOTAL; });
  var MASSA = FICHA.massaMoto + FICHA.massaPiloto;
  var Tcap = FICHA.tqNm * FICHA.TcapFator;
  var IA = 0.9 * MASSA * (FICHA.xf * FICHA.xf + FICHA.h * FICHA.h); // inercia de empinada no contato traseiro
  var XR = FICHA.entreEixos - FICHA.xf;        // CG -> eixo traseiro
  var N_ESTATICA_TRAS = MASSA * G * FICHA.xf / FICHA.entreEixos;
  var N_ESTATICA_FRENTE = MASSA * G * XR / FICHA.entreEixos;
  var FORCA_EMPINA = MASSA * G * XR / FICHA.h; // forca no pneu que tira a frente do chao
  var ARRASTO_K = 0.5 * FICHA.rho * FICHA.CdA;
  var ROLAGEM = FICHA.rolamento * MASSA * G;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // curva de pneu: sobe ao pico em ~12% de escorregamento e cai devagar depois
  // TETO DE ADERENCIA DO PNEU (o cap que segura a forca pedida pelo motor).
  // muDe() acima e' a CURVA de forca em funcao do escorregamento e vale ~0 com a roda
  // colada no chao — usar ela como teto matava o empurrao justamente quando havia
  // aderencia, e a moto so' andava com patinacao fantasma (roda parada, rpm parado).
  // Aqui o teto e' CHEIO ate' o pico e cai depois: aderencia de verdade na arrancada.
  function muCap(s) {
    var a = Math.abs(s);
    if (a <= FICHA.sPico) return FICHA.mu;
    return FICHA.mu * (1 - 0.35 * Math.min(1, (a - FICHA.sPico) / 1.2));
  }

  function muDe(s) {
    var a = Math.abs(s);
    if (a >= FICHA.sPico) return FICHA.mu * (1 - 0.08 * Math.min(1, (a - FICHA.sPico) / 1.6));
    return FICHA.mu * (a / FICHA.sPico) * (2 - a / FICHA.sPico);
  }

  // curva de torque da ficha: sobe ate 7.000 e cai ate o corte
  function torque(rpm) {
    rpm = clamp(rpm, 1200, FICHA.corte);
    var f;
    if (rpm <= FICHA.tqRpm) {
      var t = (rpm - 1200) / (FICHA.tqRpm - 1200);
      f = 0.58 + 0.42 * Math.pow(clamp(t, 0, 1), 0.65);
    } else {
      var t2 = (rpm - FICHA.tqRpm) / (FICHA.corte - FICHA.tqRpm);
      f = 1 - 0.28 * Math.pow(clamp(t2, 0, 1), 1.35);
    }
    return FICHA.tqNm * f;
  }

  function cria() {
    return {
      // longitudinal
      v: 0, we: FICHA.lenta * 2 * Math.PI / 60, w: 0, marcha: 1,
      // empinada (rad) e velocidade angular
      // SEM AJUDA (dono, 23/11: "a moto nao pode ajudar o jogador. segurando o angulo da
      // empinada, e' ele quem tem que ir controlando, se nao ele cai"). O controle de
      // empinada agora e' OFF por padrao: o jogador equilibra com gas, corpo (X/Z) e freio
      // traseiro. Quem quiser a barreira de 24 graus liga com cmd.assist = true.
      theta: 0, thetaP: 0, puxar: 0, assist: false,
      limiarEmpina: FORCA_EMPINA, bracoSo: XR, bracoDesce: FICHA.h, aTheta: 0,
      // lateral
      psi: 0, vlat: 0, lane: 0, lean: 0, leanAlvo: 0,
      // embreagem: 1 = solta (engatada), 0 = pedal no fundo
      emb: 1, modoEmb: 'auto', embManual: 0,
      // leituras
      nF: N_ESTATICA_FRENTE, nR: N_ESTATICA_TRAS,
      // suspensao: curso em metros (a partir do sag), pitch vindo dela
      sF: FICHA.sagF, sT: FICHA.sagT, pitchSusp: 0, freio: 0, topou: 0,
      fx: 0, slip: 0, sRelax: 0, slipClutch: 0, a: 0, dist: 0, tempo: 0,
      trocaT: 0, cortando: false, quedou: 0, tombou: 0, aviso: '',
      emboladaT: 0, recargaT: 0,
      // CARGA NO GARFO (24/11): freio + Z carrega a suspensao e o arremesso vem na solta
      carga: 0, freioAnt: 0, arremesso: 0, arremessoP: 0, arremessos: 0, liberadoT: 0
    };
  }

  function rpm(st) { return st.we * 60 / (2 * Math.PI); }

  // um sub-passo de integracao (chamar com dt <= 2 ms)
  function micro(st, dt, gas, embAlvo, embManualAtiva, freioCmd, nitro) {
    var ratio = RATIOS[st.marcha - 1];
    var Tmax = torque(rpm(st));
    var Teng = Tmax * gas;
    // freio-motor: sem gas e com giro, o motor arrasta
    if (gas < 0.05 && rpm(st) > FICHA.lenta * 1.1) Teng = -0.07 * Tmax;
    // CORTE = SEM COMBUSTÍVEL (22/11). torque() satura no corte e devolvia torque > 0
    // com o eixo já no teto: o motor ficava cravado em 11.000 rpm (medido em 2ª a 34 km/h)
    // e nunca voltava a acoplar depois de subir marcha — o câmbio parecia morto. No corte
    // a central corta: sem torque, só o atrito do motor, e o giro cai para poder acoplar.
    if (rpm(st) >= FICHA.corte * 0.995) Teng = -FICHA.Tfric;

    // ---- embreagem: capacidade limitada
    // BORBOLETA DE VERDADE (dono, 23/11: "aperto shift, a embreagem mostra 100% desacoplada
    // mas a moto acelera mesmo assim"). O trocaT antigo (0,10 s) era mais curto que o tempo
    // que a embreagem leva para abrir no ritmo manual (3,2/s = 0,31 s para zerar): a
    // capacidade caia so' a ~68% e o motor seguia empurrando — o ponteiro do HUD nunca
    // chegava a 0% e a moto continuava acelerando durante a troca. Agora a troca e' um
    // evento: embreagem ABRE RAPIDO (14/s = 71 ms), a IGNICAO CORTA (Teng = atrito) e ela
    // fecha tambem rapido. E' o que todo câmbio de moto faz no shift.
    var trocando = st.trocaT > 0;
    if (trocando) {
      st.trocaT -= dt;
      embAlvo = 0;
      Teng = -FICHA.Tfric;                  // corte de ignicao durante a troca
    }
    // MAO NO MANETE: abrir e' rapido (o piloto aperta), FECHAR e' lento — e' o que
    // impede a largada de virar queima de pneu. Medido no navegador (23/11): fechar em
    // 0,4 s com o motor a 11.000 rpm jogava o torque todo de uma vez, o pneu saturava
    // (slip=2) e a moto ficava a 4 km/h com o giro no corte. Fechando em ~1,1 s o motor
    // entra debaixo e a moto sai.
    var embRitmo = trocando ? 14 : (embManualAtiva ? (embAlvo > st.emb ? 0.9 : 3.2) : 0.35);
    st.emb += clamp(embAlvo - st.emb, -embRitmo * dt, embRitmo * dt);
    var cap = Tcap * clamp(st.emb, 0, 1);

    // ---- pneu: escorregamento relaxado (estavel em qualquer dt)
    var vAbs = Math.max(Math.abs(st.v), 2.5);
    var sAlvo = clamp((st.w * FICHA.R - st.v) / vAbs, -2, 2);
    var tau = Math.max(FICHA.relax / vAbs, 0.004);
    st.sRelax += (sAlvo - st.sRelax) * clamp(dt / tau, 0, 1);
    st.slip = st.sRelax;
    // curva de pneu: sobe ao pico em ~12% de escorregamento, cai devagar depois
    var muT = muDe(st.sRelax);
    var FxPrev = st.fx;

    // ---- embreagem travada (exata) ou deslizante (capacidade satura)
    var Ieq = FICHA.I_roda + FICHA.I_motor * ratio * ratio * FICHA.EFF;
    var dwLock = (Teng * ratio * FICHA.EFF - FxPrev * FICHA.R) / Ieq;
    var TclReq = Teng - FICHA.I_motor * ratio * dwLock;
    var Tcl, travada = false;
    var esc = st.we - st.w * ratio;
    // so' trava se os dois lados ja' giram junto (embreagem e' atrito, nao solda)
    if (Math.abs(esc) < 2.5 && Math.abs(TclReq) <= cap && rpm(st) < FICHA.corte) {
      travada = true;
      // travada: motor e roda giram juntos
      st.w += dwLock * dt;
      st.we = st.w * ratio;
      st.slipClutch = 0;
      Tcl = TclReq;
    } else {
      // patinando: a embreagem entrega no maximo a capacidade dela
      var sinal = esc >= 0 ? 1 : -1;
      Tcl = cap * sinal;
      // NO CORTE o motor nao entrega e nao freia alem do proprio atrito: a roda
      // nao pode ser arrastada pela capacidade de 1,6x do torque de pico.
      // 0.995: com igualdade exata o clamp de we em corte deixa rpm=10999,9999 e o
      // teste '>=' nunca dispara (foi o que travou a roda em -6320 N na 1a marcha).
      if (rpm(st) >= FICHA.corte * 0.995 && esc < 0) {
        Tcl = esc >= 0 ? 0 : -FICHA.Tfric;
        st.noCorte = 1;
        if (!st.aviso) st.aviso = 'NO CORTE — TROCA DE MARCHA';
      } else st.noCorte = 0;
      st.slipClutch = esc;
      st.we += (Teng - Tcl) / FICHA.I_motor * dt;
    }
    // motor: lenta e corte
    if (rpm(st) < FICHA.lenta) st.we = FICHA.lenta * 2 * Math.PI / 60;
    st.cortando = rpm(st) >= FICHA.corte;
    // CORTE SEM TRAVA (22/11): antes era "st.we = corte" TODOS os quadros. Efeito medido:
    // rpm grudava em 11.000 e não descia nem depois de subir marcha (2ª a 30 km/h com
    // 11.000 rpm), porque a embreagem só trava com rpm < corte (linha 129) e o eixo era
    // re-forçado no corte. O câmbio ficava morto. Agora o corte é TETO: o motor pode cair.
    if (st.cortando) st.we = Math.min(st.we, FICHA.corte * 2 * Math.PI / 60);

    // CONTROLE DE EMPINADA (23/11): a mao direita do piloto, num teclado nao existe.
    // Medido antes de existir isto: em 1a com acelerador em cheio o pneu satura em 4 ms
    // (slip 0 -> 2) e a moto SAI PATINANDO em vez de empinar, porque o pneu perde a
    // aderencia antes do chassi girar. Com o peso atras o piloto pede a empinada, entao a
    // embreagem entrega so' 10% acima do limiar — o pneu fica no pico e a frente sobe.
    if (st.assist === true && st.puxar > 0.5 && st.marcha === 1 && st.v < 27) {
      var Fass = (st.limiarEmpina || FORCA_EMPINA) * 1.10;
      var Tass = Fass * FICHA.R / (ratio * FICHA.EFF);
      if (Math.abs(Tcl) > Tass) Tcl = (Tcl < 0 ? -1 : 1) * Tass;
    }
    // ---- forca no pneu: normal traseira resolvida por iteracao (transferencia de peso)
    var T_roda = Tcl * ratio * FICHA.EFF;
    var Fdem = Math.abs(T_roda) / FICHA.R * (T_roda >= 0 ? 1 : -1);
    // NITRO DOS ITENS (dono, 23/11): empuxo extra do bico, mas a roda continua
    // limitada pela aderencia — nitro nao faz a moto colar no chao.
    if (nitro && st.v < 92) Fdem = Fdem * 1.45 + 900;
    var Fx = Math.min(Fdem, muT * N_ESTATICA_TRAS * 2);
    // CIRCULO DE ATRITO (o que o laboratorio de inercia/motor ja' dizia no modo carro):
    // inclinar gasta aderencia. O pneu traseiro so' aceita o que sobra do circulo
    // depois de pagar a forca lateral: Fx = raiz((mu*Fz)^2 - Fy^2).
    // Sem isso a moto deitada a 45 graus ainda transmitia 100% da forca de tracao.
    var FyTot = MASSA * G * Math.abs(Math.tan(st.lean));
    st.gripLon = 0;
    for (var it = 0; it < 3; it++) {
      var Nr = st.theta > 0.02
        ? MASSA * G * Math.cos(st.theta)          // frente no ar: peso todo na traseira
        : N_ESTATICA_TRAS + Math.max(Fx, 0) * FICHA.h / FICHA.entreEixos;
      Nr = Math.max(Nr, 0);
      var shareR = clamp(Nr / (MASSA * G), 0, 1);   // quanto do peso esta' na traseira
      var FyR = FyTot * shareR;
      var capLon = muT * Nr;
      var capElipse = Math.sqrt(Math.max(0, capLon * capLon - FyR * FyR));
      st.gripLon = capElipse;
      Fx = Math.min(Fdem, capElipse);
      // PARADO E PATINANDO: com a embreagem fechada e a moto a 0 km/h o pneu escorrega
      // (slip=2) e o torque do motor pede forca NEGATIVA — medido no navegador: fx=-204 N,
      // a moto era empurrada para tras enquanto a roda girava para frente. Parado, o
      // pneu que queima nao puxa a moto: no maximo fica em zero.
      if (st.v < 1 && Fx < 0) Fx = 0;
    }
    st.fx = Fx;
    st.fDem = Fdem;
    // Forca que o MOTOR pede no eixo (nao a que o pneu entrega): e' ela que o chassis
    // sente pelo basculante. Em 1a, pico de torque: 149 Nm * 9,97 * 0,92 / 0,3109 = 4.396 N.
    // USA Tcl, NAO Teng (dono, 23/11: "a moto empinou levemente a frente mesmo estando
    // parada"). Teng e' o que o motor produz NO VOLANTE; o chassis so' sente o que a
    // embreagem ENTREGA. Com o manete puxado (emb=0) a capacidade cap e' zero, Tcl e' zero
    // — antes o torque do motor girando solto ia direto para o momento de empinada e a
    // frente subia com a moto a 0 km/h. Cap. de embreagem: TcapFator 1,60 x pico.
    // TRANCO DE EMBREAGEM (embolada). O piloto de rua tira a frente do chao em 1a
    // fanando a embreagem: e' um tranco curto, nao forca sustentada. A entrada e' do
    // JOGADOR (corpo pra tras + gas cheio), o modulo so' aplica enquanto o tranco dura.
    // Sem ele, nesta ficha (188 cv, 344 kg) a forca do 1a fica em ~3.350 N e o limiar
    // com o corpo atras e' 3.355 N: a frente nunca subia. Medido em /tmp/varre5.js.
    var tranco = (st.emboladaT > 0) ? 1 + 0.22 * Math.min(1, st.emboladaT / 0.45) : 1;
    st.fMotor = Math.max(Tcl, 0) * tranco * ratio * FICHA.EFF / FICHA.R;

    // ---- FREIO (faltava: o pedal S nao fazia nada na fisica real) ----
    // Teto por aderencia do pneu dianteiro e pelo limite de "stoppie"
    // (a traseira sai do chao quando a desaceleracao passa de g*xf/h).
    freioCmd = clamp(freioCmd || 0, 0, 1);
    var Fbrk = 0;
    if (freioCmd > 0.01 && st.v > 0.25) {
      var capPneu = FICHA.freioG * FICHA.mu * MASSA * G;
      var capStoppie = MASSA * G * FICHA.xf / FICHA.h;
      Fbrk = Math.min(freioCmd * capPneu, capStoppie);
    }
    st.freio = Fbrk;
    var FxTot = Fx - Fbrk;              // longitudinal com sinal: freio carrega a frente

    // ---- transferencia de carga (usa FxTot COM sinal) ----
    var dN = FxTot * FICHA.h / FICHA.entreEixos;
    st.nR = Math.max(0, st.theta > 0.02 ? MASSA * G * Math.cos(st.theta)
      : N_ESTATICA_TRAS + dN);
    st.nF = Math.max(0, N_ESTATICA_FRENTE - dN);

    // ---- suspensao: mola + amortecedor (F = k*s + c*sv), 1a ordem por tau=c/k ----
    var sFalvo = FICHA.sagF + (st.nF - N_ESTATICA_FRENTE) / FICHA.kF;
    var sTalvo = FICHA.sagT + (st.nR - N_ESTATICA_TRAS) / FICHA.kT;
    var tauF = FICHA.cF / FICHA.kF, tauT = FICHA.cT / FICHA.kT;
    st.sF += (sFalvo - st.sF) * (1 - Math.exp(-dt / tauF));
    st.sT += (sTalvo - st.sT) * (1 - Math.exp(-dt / tauT));
    var sF0 = st.sF, sT0 = st.sT;
    st.sF = clamp(st.sF, 0, FICHA.cursoF);
    st.sT = clamp(st.sT, 0, FICHA.cursoT);
    st.topou = (sF0 !== st.sF || sT0 !== st.sT) ? 1 : 0;
    // nariz para baixo quando o garfo afunda mais que o amortecedor
    st.pitchSusp = (st.sT - st.sF) / FICHA.entreEixos;

    // ---- roda traseira (so' no modo deslizante; travada ja' foi integrada acima)
    if (!travada) {
      st.w += (T_roda - Fx * FICHA.R) / FICHA.I_roda * dt;
      // RODA QUE NAO PARA DE GIRAR (achado do cambio, 23/11): o Fbrk so' agia no CORPO
      // (st.v) — a roda nunca recebia freio. Medido freando de 6a: a moto parava em
      // 0,4 km/h com a RODA TRASEIRA a 88 km/h (w=78,6 rad/s) e o motor preso em
      // 4.368 rpm; era isso que impedia a caixa de descer. Com o freio apertado a roda
      // nao pode girar mais rapido que a propria moto: o excedente sai em 1 ordem
      // (tau ~ 60 ms), sem salto.
      if (freioCmd > 0.02) {
        var wMaxFreio = st.v / FICHA.R + 1.0;
        if (st.w > wMaxFreio) st.w += (wMaxFreio - st.w) * (1 - Math.exp(-dt / 0.06));
      }
      if (st.w < 0 && st.v <= 0.1) st.w = 0;
    }
    // A roda so' integra no ramo deslizante: no ramo travado quem manda e' o conjunto
    // motor+roda. (A projecao "roda = v/R" foi tentada em 22/11 e matou o empurrao,
    // porque a forca do pneu aqui e' derivada do escorregamento — ver muDe acima.)

    // ---- corpo
    var arrasto = st.v > 0 ? ARRASTO_K * st.v * st.v : 0;
    var rolagem = st.v > 0.1 ? ROLAGEM : 0;
    var a = (FxTot - arrasto - rolagem) / MASSA;
    st.a = a;
    st.v = Math.max(0, st.v + a * dt);
    st.dist += st.v * dt;

    // ---- empinada: MOMENTO REAL em torno do contato traseiro, INTEGRADO (23/11)
    // O EMPINO EXISTE, MAS NINGUEM TINHA O QUE VER (dono, 23/11: "eu nao consigo de
    // jeito nenhum empinar"). Antes daqui existia arcade disfarcado: 'sobra' + mola
    // invertida mirando 0,42 rad e um puxao FIXO de 0,62 sempre que marcha<=2 e v<22 m/s
    // — a moto empinava SOZINHA em 2a a 79 km/h, sem o piloto fazer nada. Agora:
    //   * o angulo e' a INTEGRAL do momento em torno do contato traseiro, nao mola;
    //   * o unico pedaco do piloto e' o CORPO, e ele entra na GEOMETRIA (XR e h);
    //   * a forca que empina e' a do TREN (torque no eixo), nao a que o pneu consegue
    //     passar: o chassis reage ao torque do motor pelo basculante, com ou sem
    //     patinacao. Usar Fx aqui era o que matava a empinada — em 1a o pneu devolvia
    //     475 N de 4.396 N pedidos e a frente nunca subia.
    var FxM = Math.max(st.fMotor || 0, 0) - Math.max(Fbrk || 0, 0);
    // FREIO TRASEIRO BAIXA A FRENTE (dono, 23/11: sem ajuda, ele tem que controlar).
    // O caliper traseiro reage no basculante e faz momento contrario ao do motor; e' o
    // freio de tras que o piloto de verdade usa para nao passar do ponto de equilibrio.
    // Sem isso, tirar o controle de empinada deixaria o jogador sem NENHUMA alavanca
    // para descer a frente — so' o tempo.
    // Jogar o corpo para tras: 80 kg andando 0,25 m dentro um conjunto de 344 kg move o
    // CG do conjunto em 80*0,25/344 = 0,058 m. Ele senta tambem 0,02 m mais alto.
    var pux = clamp(st.puxar || 0, 0, 1);
    // ARREMESSO (24/11): a manobra do dono e' carregar a frente no freio+Z e DESPEJAR o
    // corpo para tras na solta. Enquanto a carga esta' liberada (liberadoT), a geometria
    // usada e' a do corpo atras (0,85 de puxao) — e' o que o piloto faz no instante do
    // arremesso, e sem isso o Z que ele segurava mantinha o limiar em 3.750 N e a
    // manobra morria em 2 graus (medido em scripts/teste_carga_garfo.js).
    if (st.liberadoT > 0 && pux < 0.85) pux = 0.85;
    var XRd = XR - FICHA.cgPuxao * pux;
    var hd = FICHA.h + FICHA.cgPuxaoH * pux;
    st.limiarEmpina = MASSA * G * XRd / hd;     // N no pneu que tira a frente do chao
    st.bracoSo = XRd * Math.sin(st.theta) + hd * Math.cos(st.theta);
    st.bracoDesce = XRd * Math.cos(st.theta) - hd * Math.sin(st.theta);
    // AMORTECIMENTO DE ARFAGEM: o piloto nao e' um corpo solto — ele braceia no guidon e
    // a suspensao traseira resiste ao giro. Sem este termo o angulo atravessa o ponto de
    // equilibrio com 200-300 graus/s e NENHUM ajuste de gas segura: medido em
    // /tmp/teste_hold.js (cortar o gas a 11 graus ainda ia ao tombo). E' dissipacao real,
    // nao ajuda: ele nunca levanta a moto, so' freia o giro.
    var aTh = (FxM * st.bracoSo - MASSA * G * st.bracoDesce - FICHA.pitchC * st.thetaP) / IA;
    // CONTROLE DE EMPINADA: o unico pedaco nao-fisico do modulo, e ele existe por um
    // motivo medido: acima do limiar NAO existe equilibrio — o CG passa por cima do
    // contato traseiro a 51 graus e a moto laca. E' o mesmo papel do wheelie control de
    // largada de verdade. `st.assist = false` desliga e a moto vai a 69 graus e tomba.
    // APOIO DE 80 GRAUS = PARADA MECANICA (dono, 23/11). MEDIDO antes de trocar isto:
    // em 80 graus o torque da gravidade no pneu traseiro e' de +5.027 N.m EMPURRANDO
    // PARA TRAS (bracoDesce = 0,74*cos80 - 0,60*sin80 = -0,46 m, ou seja o CG ja' passou
    // do contato). A barreira por mola que existia (empinaK 3000) precisaria de 1,68 rad
    // de erro para igualar isso — ou seja, ela nunca seguraria 80: a moto ia a 96 graus e
    // deitava. O que segura de verdade uma moto a 80 graus e' a roda de apoio (o "apoio"
    // que o dono descreveu), que e' forcada e nao depende de mola: passa de empinaMax, o
    // angulo PARA e a velocidade de giro PARA CIMA morre. Para baixo fica livre — entao a
    // DESCIDA continua sendo do piloto (gas/freio), como ele pediu.
    st.aTheta = aTh;
    st.thetaP += aTh * dt;
    // RAMPA DE SUBIDA (dono, 23/11: "...o equilibrio fora do apoio, que e' justamente
    // alcancado com a expertise no acelerador"). MEDIDO antes deste limite: de 45 a 79
    // graus em 175 ms = 194 graus/s. A faixa verde do inclinometro passava num piscar e
    // nao existia jogo de gas nenhum — so' o "sobe e trava". Um wheelie control de
    // verdade nao deixa a frente subir a 200 graus/s: o teto aqui e' 0,55 rad/s
    // (31,5 graus/s) e a janela de 45 a 79 passa a durar ~1,1 s — da' para segurar.
    // E' limite SO' de subida: a descida continua solta, como o dono pediu.
    if (st.assist === true && st.thetaP > 0.55) st.thetaP = 0.55;
    st.theta += st.thetaP * dt;
    if (st.assist === true && st.theta > FICHA.empinaMax) {
      st.theta = FICHA.empinaMax;
      if (st.thetaP > 0) st.thetaP = 0;
    }
    // DESCIDA CONTROLADA PELO PILOTO (dono, 23/11: "...e o jogador tentar controlar a
    // descida tambem"). MEDIDO: acima do ponto de equilibrio (atan(XR/h) = 51°) a
    // gravidade EMPURRA PARA TRAS — a 80° sao +17,9 rad/s2. Fechar o gas sozinho nao
    // derruba a frente (medido em /tmp/desce80.js: 8 s soltando tudo e o angulo ficou
    // cravado em 80°; so' o freio a 60% descia). Na moto de verdade quem baixa a frente
    // ai e' o piloto fechando o gas e jogando o peso pra frente — e' isso que este termo
    // representa, e SO' acima do equilibrio, onde nao existe mais estabilidade propria.
    // Com gas aberto nada muda: ele segura no apoio.
    var equil = Math.atan2(XR, FICHA.h);
    if (st.assist === true && st.theta > equil) {
      var fecha = clamp((0.35 - gas) / 0.35, 0, 1);
      if (fecha > 0) {
        var alvoP = -1.10 * fecha;                    // rad/s para baixo no maximo
        if (st.thetaP > alvoP) st.thetaP = Math.max(alvoP, st.thetaP - 40 * dt);
      }
    }
    if (st.theta <= 0) { st.theta = 0; st.thetaP = Math.max(0, st.thetaP); }
    st.empinando = st.theta > 0.05 ? 1 : 0;
    if (st.theta > FICHA.empinaTombar) {
      if (!st.tombou) { st.tombou = 1; st.aviso = 'TOMBOU PARA TRAS'; }
      // NAO CRAVA O ANGULO (dono, 23/11: "que trava a moto ali quase nos 90 graus ...
      // e ai o piloto vai aprendendo a encontrar o ponto da empinada na volta da moto pro
      // chao"). Antes o theta era fixado em 69 graus e o thetaP zerado: a moto congelava
      // no ar. Agora ela continua girando para tras com a inercia que ja tinha; o unico
      // teto e' 100 graus, para o modelo visual nao dar volta completa antes do respawn.
      if (st.theta > 1.75) { st.theta = 1.75; st.thetaP = 0; }
    }
    st.tempo += dt;
  }

  var passo = function (st, dt, cmd) {
    cmd = cmd || {};
    st.__chamadas = (st.__chamadas || 0) + 1;   // instrumentação: prova que a física roda
    dt = clamp(dt || 0.016, 0.001, 0.05);
    var gas = clamp(cmd.gas || 0, 0, 1);

    // CORPO DO PILOTO: entrada analogica, nao botao de animacao. O piloto leva 0,35 s
    // para jogar o peso para tras e o mesmo para voltar. Sem isso o angulo e' o mesmo em
    // 1a e em 6a, que e' o que fazia a empinada parecer decorada.
    if (cmd.assist !== undefined && cmd.assist !== null) st.assist = !!cmd.assist;
    var puxAlvo = clamp(cmd.puxar || 0, -0.5, 1);
    st.puxar += clamp(puxAlvo - st.puxar, -dt / 0.35, dt / 0.35);

    // ---- CARGA NO GARFO + ARREMESSO (dono, 24/11) -------------------------------
    // Pedido dele: "em velocidade aperta o freio com tudo junto com a tecla Z, que joga o
    // peso da gravidade pra frente... aí ele vai controlando o equilíbrio e a distância".
    // O que a fisica diz, e que por isso o gesto funciona:
    //   1) frear joga a carga no garfo: nF sobe Fbrk*h/L e sF vai de 29,8 mm para 58,4 mm
    //      (MEDIDO no teste, freio a 100% a 47 km/h). Sao 28,6 mm de mola comprimida:
    //      E = 0,5*18.600*(0,0286)^2 = 7,6 J guardados no garfo, mais o amortecedor
    //      traseiro esticando.
    //   2) soltar o freio devolve essa energia em velocidade de arfagem:
    //      w = sqrt(2E/IA) com IA=306,9 kg.m2 -> 0,22 rad/s (12,6 graus/s) de arremesso.
    //   3) e o resto quem faz e' o piloto: com a frente ja' carregada, ele abre o gas no
    //      mesmo instante. E' o mesmo tranco da embolada (ver tranco em micro), agora
    //      liberado pela carga — sem carga, abrir o gas nao levanta nada (auto-embreagem
    //      limita a 97% do limiar de empinada).
    // Guardar a carga exige SEGURAR: 0,45 s para encher, e ela morre em 0,5 s se ele
    // soltar o Z antes de soltar o freio. Empinar vira gesto de tempo, nao sorte.
    var fBrk = clamp(cmd.freio || 0, 0, 1);
    st.arremesso = 0;
    st.liberadoT = Math.max(0, (st.liberadoT || 0) - dt);
    var carregando = (fBrk > 0.80 && st.puxar < -0.25 && st.v > 8 && st.theta < 0.12);
    if (carregando) {
      st.carga = Math.min(1, (st.carga || 0) + dt / 0.45);
    } else if ((st.carga || 0) > 0 && fBrk < 0.30) {          // SOLTOU o freio = arremesso
      if (st.carga >= 0.5 && gas > 0.5) {
        var dF = Math.abs(st.sF - FICHA.sagF), dT = Math.abs(st.sT - FICHA.sagT);
        var E = 0.5 * FICHA.kF * dF * dF + 0.5 * FICHA.kT * dT * dT;   // joules reais
        var wArremesso = Math.min(0.55, Math.sqrt(2 * E / IA));        // rad/s
        st.thetaP += wArremesso;
        st.emboladaT = 0.45;              // tranco de embreagem do mesmo gesto (1,22x)
        st.recargaT = Math.max(st.recargaT || 0, 0.9);
        // LIBERA A EMPINADA (1,1 s): a auto-embreagem segura o motor a 97% do limiar de
        // empinada para a moto NAO empinar sozinha (ver Fcap em passo). Depois do gesto o
        // piloto pediu a empinada — entao o teto deixa de ser anti-wheelie e passa a ser
        // a aderencia do pneu. Sem isso a manobra morria em 2 graus: MEDIDO no teste
        // (theta subia a 0,18 rad/s e caia para 0,06 em 0,2 s porque o fMotor voltava
        // para 3.279 N, abaixo dos 3.750 N do limiar).
        st.liberadoT = 1.10;
        st.arremesso = 1; st.arremessoP = wArremesso;
        st.arremessos = (st.arremessos || 0) + 1;
      }
      st.carga = 0;
    } else if (!carregando) {
      st.carga = Math.max(0, (st.carga || 0) - dt / 0.5);
    }
    st.freioAnt = fBrk;

    // EMBOLADA DE EMBREAGEM: corpo pra tras + gas cheio + 1a e' o gesto que levanta a
    // frente. Dura 0,45 s e so' volta depois de 1,2 s (recarga), para nao virar metralha.
    st.emboladaT = Math.max(0, (st.emboladaT || 0) - dt);
    st.recargaT = Math.max(0, (st.recargaT || 0) - dt);
    if (st.puxar > 0.75 && gas > 0.85 && st.marcha === 1 && st.v > 11 && st.v < 34 &&
        st.theta < 0.12 && st.recargaT <= 0) {
      st.emboladaT = 0.45; st.recargaT = 1.2;
    }

    // cambio manual
    if (cmd.trocar) {
      var nova = clamp(st.marcha + cmd.trocar, 1, 6);
      // 0,18 s: abre (71 ms), troca, fecha (71 ms). Com 0,10 s a embreagem nem chegava a
      // abrir e o shift era so' um solavanco (medido, ver comentario do trocaT).
      if (nova !== st.marcha) { st.marcha = nova; st.trocaT = 0.18; }
    }

    // inclinacao: alvo vem do mouse; limite real de aderencia
    var limLean = Math.atan(FICHA.mu) * 0.92;          // ~47 graus
    if (cmd.steer !== undefined && cmd.steer !== null) {
      // guidon continuo: o jogador inclina, a moto vira e sai da linha.
      // parada nao vira: sem velocidade nao existe forca centripeta
      // sem guidon morto: antes so' virava acima de 2,5 m/s (9 km/h) e o dono mediu
      // "moto parada > seta > acelera > so' vai pro lado depois de..." — a moto ficava
      // deitada 47 graus PARADA sem sair do lugar e so' deslocava quando ganhava velocidade.
      // De pe' a moto ja' obedece o guidon (0,6 m/s = 2 km/h de rolagem).
      var esc = st.v < 0.6 ? 0 : cmd.steer;
      // INCLINACAO DE CURVA ESCALA COM A VELOCIDADE (dono, 23/11: "moto parece estar
      // deslizando lateralmente"). MEDIDO antes: guidon total a 250 km/h inclinava 49
      // graus e a moto andava 2,9 m/s de lado — inclinacao de curva de 500 m com a moto
      // quase reta na pista. O olho le isso como derrapagem, e com razao.
      // Agora a inclinacao e' a de uma curva de verdade nos DOIS extremos:
      //   * abaixo de 9 m/s ela SOBE com a velocidade (yaw constante: parada inclina pouco,
      //     porque curva apertada a 10 km/h e' 8 graus, nao 47 — era isso que fazia a moto
      //     "deitar parada" e so' andar de lado depois);
      //   * acima de 9 m/s ela CAI com a velocidade (aceleracao lateral constante: 47 graus
      //     a 250 km/h e' curva de 500 m, nao troca de faixa).
      // MEDIDO em /tmp/coerencia.js e /tmp/leanzinho.js.
      // PESO DE DIRECAO (dono, 23/11: "a moto ficou um pouco pesada demais pra ir da
      // direita pra esquerda e vice versa"). MEDIDO na faixa de 0,22: a 100 km/h a
      // inclinacao caia para 15,9 graus -> 2,80 m/s de lado (0,29 g) -> 5,7 s para cruzar
      // os 16 m da via. Corredor urbano de verdade troca de lado a ~0,5 g. Piso subiu
      // para 0,52: a 100 km/h da' 26,6 graus e 4,9 m/s de lado (0,50 g), os mesmos 16 m
      // em ~3,3 s. Embaixo de 9 m/s nada mudou: o sino continua mandando (curva apertada).
      var fVel = clamp(st.v / 9, 0.05, 1) * clamp(9 / Math.max(st.v, 1), 0.52, 1);
      st.leanAlvo = clamp(esc * limLean * fVel, -limLean, limLean);
    } else if (cmd.alvoLane !== undefined && cmd.alvoLane !== null) {
      // mouse manda a FAIXA: inclina para corrigir o desvio e se levanta ao chegar
      var err = cmd.alvoLane - st.lane;
      st.leanAlvo = clamp(0.16 * err - 0.30 * st.vlat, -limLean, limLean);
    } else {
      st.leanAlvo = clamp(cmd.leanAlvo || 0, -limLean, limLean);
    }
    st.lean += (st.leanAlvo - st.lean) * (1 - Math.exp(-dt / 0.14));
    var aLat = G * Math.tan(st.lean);
    if (Math.abs(aLat) > FICHA.mu * G * 1.06 && st.v > 6) {
      st.aviso = 'PASSOU DA ADERENCIA LATERAL';
      st.quedou = Math.max(st.quedou, 0.4);
    }

    // embreagem: manual (jogador) ou automatica (controle de largada, igual ao carro)
    var embAlvo, manualAtiva = cmd.embManual !== null && cmd.embManual !== undefined;
    if (manualAtiva) {
      embAlvo = clamp(cmd.embManual, 0, 1);
      st.modoEmb = 'manual';
    } else {
      st.modoEmb = 'auto';
      var ratio = RATIOS[st.marcha - 1];
      // forca que o pneu aceita sem patinar e sem empinar (largada ideal = logo abaixo do limiar)
      // 0,97 = anti-wheelie: a moto NAO empina sozinha com o gas aberto. Com a empinada
      // liberada pelo gesto de carga no garfo (st.liberadoT, ver acima), o teto passa a
      // ser a aderencia do pneu — ali quem pediu a empinada foi o piloto, nao o acaso.
      var tetoEmpina = (st.liberadoT > 0) ? 1.05 : 0.97;
      var Fcap = Math.min(FICHA.mu * st.nR, tetoEmpina * (st.limiarEmpina || FORCA_EMPINA));
      var TclAlvo = Fcap * FICHA.R / (ratio * FICHA.EFF);
      var Teng = torque(rpm(st)) * Math.max(gas, 0.001);
      embAlvo = gas > 0.02 ? clamp(TclAlvo / Math.max(Teng, 1), 0, 1) : 1;
      if (st.v < 2.5 && gas > 0.3 && rpm(st) < 5200) embAlvo = Math.min(embAlvo, 0.55);
      // ARREMESSO ENGATADO (24/11): quando o piloto faz o gesto (freio + Z e solta), a
      // embreagem fecha de vez e o motor entrega o que tem. MEDIDO sem isto: o fMotor
      // oscilava 3.169-3.735 N contra os 3.750 N do limiar e o angulo morria em 2 graus —
      // era a auto-embreagem modulando para nao empinar, justo no gesto que PEDE empinada.
      if (st.liberadoT > 0 && gas > 0.5) embAlvo = 1;
    }

    // integra em sub-passos de 1 ms: embreagem rigida com dt grande oscila
    var n = Math.max(1, Math.ceil(dt / 0.001));
    var h = dt / n;
    var freioCmd = clamp(cmd.freio || 0, 0, 1);   // pedal de freio (S)
    for (var i = 0; i < n; i++) {
      st.__microN = (st.__microN || 0) + 1;
      try { micro(st, h, gas, embAlvo, manualAtiva, freioCmd, !!(cmd && cmd.nitro)); }
      catch (e) {
        st.__erroMicro = (e && e.message ? e.message : String(e)) + ' sub=' + i + '/' + n;
        throw e;
      }
    }

    // lateral: yaw vem do angulo de inclinacao (curva de equilibrio)
    if (!st.quedou) {
      var vRef = Math.max(st.v, 3);
      var yaw = (G * Math.tan(st.lean)) / vRef;
      st.psi += yaw * dt;
      if (!isFinite(st.psi)) st.psi = 0;
      // DERIVA LATERAL — "igual sabonete" (dono, 23/11), CORRIGIDA E DEPOIS COERENTE.
      // O psi e' o ANGULO de guinada: com ele a moto anda de lado (vlat = v*sin(psi)).
      // O defeito era o caster (auto-centro) rodando SEMPRE: segurando o guidon ele
      // puxava o psi para o equilibrio e a moto ficava DEITADA 49 graus andando quase
      // reta — a mentira que o olho le como derrapagem. Agora o auto-centro so' age
      // quando o guidon esta SOLTO (o piloto realinhando com a pista); com o guidon na
      // mao a guinada anda na taxa verdadeira do lean: vira o que a inclinacao manda.
      // MEDIDO antes (47 graus a 270 km/h): 21 m/s de lado e continuava depois de soltar.
      var segurando = (cmd.steer !== undefined && cmd.steer !== null && Math.abs(cmd.steer) > 0.05);
      var caster = segurando ? 0 : (3.0 + 4.5 * Math.min(1, st.v / 30));   // solto: 3,0/s -> 7,5/s a 108+
      if (!segurando) st.psi -= st.psi * caster * dt;
      // teto: 0,55 rad (31 graus) e' curva de verdade; acima disso a moto ja' saiu da
      // pista ha' muito, quem para ela e' a murreta. Sem queda artificial: guinar nao
      // e' derrapar.
      if (Math.abs(st.psi) > 0.55) st.psi = (st.psi > 0 ? 1 : -1) * 0.55;
      st.vlat = st.v * Math.sin(st.psi);
      st.lane += st.vlat * dt;
      // COLISAO REAL: murreta. Bate, perde velocidade e cai se for rapido.
      // CANTEIRO REVISADO (23/11 noite): asfalto mede 16 m (borda em 8,0) e o acostamento
      // de cascalho vai ate 11,2 — 10,9 deixa pisar no cascalho e bater na beirada. O 26
      // de antes deixava a moto andar no deserto a 155 km/h sem arrasto (video 23/11 11h18).
      var meia = (cmd.meiaPista === undefined ? 10.9 : cmd.meiaPista);
      st.bateuT = Math.max(0, (st.bateuT || 0) - dt);
      // CASCALHO: entre a borda do asfalto (8,0) e a beirada (10,9) a moto perde aderencia
      // e velocidade. Sem isso "sair da pista" era so' andar de lado na grama.
      st.foraPista = Math.max(0, Math.min(1, (Math.abs(st.lane) - 8.0) / 1.6));
      if (st.foraPista > 0 && st.v > 1) {
        st.v -= st.v * 0.42 * st.foraPista * dt;       // arrasto de terra/cascalho
        st.tremor = st.foraPista;                       // a malha treme (leitura, nao comando)
      } else if (!st.foraPista) { st.tremor = 0; }
      if (Math.abs(st.lane) > meia) {
        var entra = Math.abs(st.vlat);     // velocidade COM que entrou na murreta
        st.lane = (st.lane > 0 ? 1 : -1) * meia;
        st.psi = 0; st.vlat = 0;
        if (st.bateuT <= 0 && entra > 0.8) {   // UM impacto por contato, so se entrou de fato
          st.lean *= 0.4; st.bateuT = 0.6;
          if (st.v > 12) { st.quedou = Math.max(st.quedou, 1.2); st.aviso = 'BATEU NA MURETA'; }
          st.v *= 0.62;
          // O IMPACTO FRENA A MOTO INTEIRA: roda e motor caem junto com a carroceria.
          // Sem isso a roda continua a 150 km/h com a moto a 65, a embreagem trava nesse
          // descompasso e o rpm fica cravado — era o "rpm nao caiu" do dono apos a murreta.
          st.w *= 0.62; st.we *= 0.62;
        }
      }
    } else {
      // CONTAGEM COM PISO: antes ficava negativa e "!st.quedou" virava falso para
      // sempre — a moto atordoada pela murreta nunca mais voltava a esterçar.
      st.quedou = Math.max(0, st.quedou - dt);
      if (st.quedou === 0 && st.aviso === 'BATEU NA MURETA') st.aviso = '';
      st.vlat = 0;
    }
    return st;
  };

  var API = {
    FICHA: FICHA, RATIOS: RATIOS, MASSA: MASSA, Tcap: Tcap, IA: IA,
    FORCA_EMPINA: FORCA_EMPINA, torque: torque, cria: cria, passo: passo, rpm: rpm,
    // FICHA exposta: fonte única do sag/curso para o desenho (moto.js). Antes o desenho
    // repetia 0,030/0,032 na mão e ficava fora do ar quando a ficha mudava.
    ficha: FICHA,
    maxLean: Math.atan(FICHA.mu) * 0.92,
    // empinada: maxima (controle de empinada) e de tombar; 51 graus e' o ponto onde o CG
    // passa por cima do contato traseiro (atan(XR/h)) — acima dele nao existe equilibrio.
    EMPINA: { max: FICHA.empinaMax, tomb: FICHA.empinaTombar,
              equilibrio: Math.atan(XR / FICHA.h) },
    kmh: function (st) { return st.v * 3.6; },
    graus: function (r) { return r * 180 / Math.PI; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.MOTO_FIS = API;
})(typeof window !== 'undefined' ? window : globalThis);
