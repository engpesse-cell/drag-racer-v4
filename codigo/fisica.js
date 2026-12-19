// fisica.js — dinamica do carro de arrancada (modelo de carro inteiro, SI).
//
// O que este arquivo NAO inventa: a curva de torque. Ela vem de curvas.json, medida
// no proprio engine_sim (dinamometro travando o giro e es_torque_nm lendo o torque).
// O que este arquivo modela de verdade (e o que faz o carro andar diferente de carro
// para carro):
//   - embreagem com capacidade limitada: patina, engata, e da' o tranco da largada
//   - inercia refletida da marcha (marcha curta "pesa" o motor)
//   - curva de pneu com pico e queda (patinacao de verdade, nao rampa)
//   - transferencia de peso na arrancada (eixo motriz ganha carga)
//   - arrasto aerodinamico com v^2 e atrito de rolamento
//   - corte de giro com histerese (o vaivem do ponteiro e' emergente)
//   - nitro como POTENCIA extra (por isso empurra mais em giro baixo)
//   - temperatura do motor subindo com carga e caindo com velocidade (arrefecimento)
//
// Unidades: m, s, kg, N, Nm, rad/s, K(kelvin/kWh). rpm so na saida, para tela e audio.

window.Fisica = (function () {
  var TAU = Math.PI * 2;
  var RHO = 1.225, G = 9.81;

  // Relacoes de marcha padrao de caixa de rua (progressivas). O diferencial e' calculado
  // por carro para que o corte em ultima marcha caia na velocidade maxima REAL do motor
  // (potencia limitada pelo arrasto) — assim a marcha nunca e' inventada.
  var CAIXAS = {
    4: [2.95, 1.94, 1.34, 1.00],
    5: [3.05, 1.90, 1.34, 1.00, 0.80],
    6: [2.95, 1.86, 1.41, 1.12, 0.92, 0.76]
  };

  function interp(curva, rpm) {
    if (!curva || !curva.length) return 0;
    if (rpm <= curva[0][0]) return curva[0][1];
    for (var i = 1; i < curva.length; i++) {
      if (rpm <= curva[i][0]) {
        var a = curva[i - 1], b = curva[i];
        var f = (rpm - a[0]) / Math.max(1, b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * f;
      }
    }
    return curva[curva.length - 1][1];
  }

  // Abaixo da primeira faixa medida o torque medido nao serve: o dinamometro do sim
  // segura o giro e o motor nao enche, entao a leitura cai para valores que nenhum motor
  // a plena carga entrega (medido: 18 Nm a 1700 rpm num 1.8 16V). Isso e' artefato da
  // MEDICAO, nao do motor. Correcao declarada: rampa linear de 55% do primeiro ponto
  // medido (a 800 rpm) ate 100% na primeira faixa. Nao mexe no pico nem no resto da curva.
  function comBase(curva) {
    if (!curva || !curva.length) return curva;
    var t1 = curva[0][1];
    var base = [[500, t1 * 0.40], [800, t1 * 0.55]];
    if (curva[0][0] > 800) return base.concat(curva);
    return curva;
  }

  // pico da curva (Nm e rpm) — usado para pontos de troca e para o rival
  function pico(curva) {
    var m = 0, r = 0;
    for (var i = 0; i < curva.length; i++) if (curva[i][1] > m) { m = curva[i][1]; r = curva[i][0]; }
    return { tq: m, rpm: r };
  }
  function potPico(curva) {
    var m = 0, r = 0;
    for (var i = 0; i < curva.length; i++) {
      var pw = curva[i][1] * curva[i][0] * TAU / 60;
      if (pw > m) { m = pw; r = curva[i][0]; }
    }
    return { w: m, rpm: r };
  }

  // ------------------------------------------------------------------ fabrica
  // cfg: { curva:[[rpm,Nm],...], redline, massa(kg), cilindros, cd, area, mu,
  //        roda(m), dist_peso, h_cg, entre_eixos, marchas(nº), nitroHp, nome }
  function cria(cfg) {
    cfg = Object.assign({}, cfg, { curva: comBase(cfg.curva) });
    var c = {
      nome: cfg.nome || 'carro',
      curva: cfg.curva,
      redline: cfg.redline || 6500,
      massa: cfg.massa || 1300,
      cyls: cfg.cilindros || 4,
      cd: cfg.cd || 0.33,
      area: cfg.area || 1.95,
      mu: cfg.mu || 1.18,
      mu_liso: (cfg.mu || 1.18) * 0.78,
      slip_pico: 0.10,
      roda: cfg.roda || 0.335,
      dist_peso: cfg.dist_peso || 0.52,
      // TRACAO. O modelo nasceu com UM eixo motriz (dist_peso = fracao do peso nele).
      // Para tracao integral os DOIS eixos puxam: o peso que sai da frente entra atras, entao
      // (a) a fracao de peso que gera forca e' 1,00 e (b) a transferencia longitudinal se
      // anula entre os eixos (nao ha eixo "sem tracao" para aliviar). RWD fica exatamente
      // como era: awd=false => dist_eixo=dist_peso e transferencia ligada.
      awd: !!cfg.awd,
      // lado motriz: 'rwd' (padrao) | 'fwd' | 'awd'. E' o que decide QUAL eixo esquenta no
      // borrachao: RWD traseiro, FWD dianteiro, AWD os quatro (e neste o carro crepia).
      tracao: cfg.tracao || (cfg.awd ? 'awd' : (cfg.fwd ? 'fwd' : 'rwd')),
      // JANELA TERMICA DO COMPOSTO — vem de pecas/catalogos.js (cfg.pneuJanela), com estes
      // padroes de pneu de rua quando o carro nao declarar nada.
      pneuJanela: Object.assign({
        tAmb: 30, tFrio: 35, tIdeal: 90, tLimite: 140, tPassado: 220,
        muFrio: 0.80, muPassado: 0.62,
        kAquec: 0.00018,         // K por joule dissipado no eixo (~25 K/s a 140 kW)
        convBase: 0.004, convVel: 0.0008  // 1/s — tau ~250 s parado, ~23 s a 50 m/s
      }, cfg.pneuJanela || {}),
      h_cg: cfg.h_cg || 0.45,
      entre_eixos: cfg.entre_eixos || 2.65,
      I_motor: 0.22,                 // kg.m2 — virabrequim + volante
      I_roda: 2.6,                   // kg.m2 — 4 rodas + semi-eixos
      Tcap: 0,                       // capacidade da embreagem (Nm) — calculada abaixo
      nitroW: (cfg.nitroHp || 0) * 745.7,
      nitroKg: cfg.nitroKg === undefined ? 2.2 : cfg.nitroKg
    };
    var pk = pico(c.curva), pw = potPico(c.curva);
    c.picoTq = pk.tq; c.picoTqRpm = pk.rpm;
    c.picoPotW = pw.w; c.picoPotRpm = pw.rpm;
    // Capacidade da embreagem: ~1,35x o torque de pico. O piloto modula o engate (ver
    // o controlador 'auto' no passo); com isto a embreagem cheia nao sufoca o motor.
    c.Tcap = Math.max(90, pk.tq * 1.35);
    // Numero de marchas por faixa de giro: motor de giro alto usa 6, motor de caminhao 4-5.
    var n = c.redline >= 8000 ? 6 : (c.redline >= 6000 ? 5 : (c.redline >= 4500 ? 5 : 4));
    // Motor muito lento (Merlin, radial) com 4 marchas.
    c.marchas = (CAIXAS[n] || CAIXAS[5]).slice();
    // Diferencial: dimensionado pela TRACAO, nao pela velocidade final. A 1a marcha deve
    // usar o motor no limite de aderencia no pico de torque. Dimensionar pela velocidade
    // maxima teorica deixava a 1a longa (105 km/h de 1a num carro de 226 hp), o motor nunca
    // chegava ao ponto de troca e o carro nao passava da 2a — ET de 20 s onde a rua faz 13.
    //
    // MEDIDO (16/11, bancada/prontidao.js): a formula antiga mirava mu*peso do eixo SEM a
    // transferencia de peso da largada e SEM o atrito interno que o motor tem que vencer
    // antes de entregar torque na roda. Erro sistematico: Fx/Fgrip = 0,70 em 7 de 9 carros
    // (60 ft do EJ25 em 3,56 s; um 16 s de rua faz 2,4-2,6 s). Ou seja: a frota largava com
    // 70% do pneu por construcao, nao por falta de motor. Agora o alvo e' o limite com
    // transferencia (mu*Fz/(1 - mu*h/L), o 1,26x que a massa joga no eixo motriz) sobre o
    // torque LIQUIDO no pico (T - atrito). 0,97: fica na borda do pico de mu, sem sair dele.
    var atrPk = pk.tq * (0.06 + 0.09 * Math.min(1, pk.rpm / c.redline));
    // AWD: 100% do peso nos eixos motrizes e sem transferencia entre eixos (ver comentario em cfg).
    var distEixo = c.awd ? 1.0 : c.dist_peso;
    var transfEixo = c.awd ? 0.0 : 1.0;
    var FgripMax = c.mu * c.massa * G * distEixo / Math.max(0.2, 1 - transfEixo * c.mu * c.h_cg / c.entre_eixos);
    var rel1 = (0.97 * FgripMax * c.roda) / Math.max(40, (pk.tq - atrPk) * 0.92);
    c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));
    c.FgLar = FgripMax;                        // limite de forca no eixo motriz (N)
    // Giro de largada DERIVADO, nao constante: o menor giro que ja' entrega o limite do pneu
    // na 1a marcha (torque liquido na roda = 0,97 do que o pneu aceita). Carro forte larga em
    // giro baixo e sobe; carro fraco so' alcanca o limite no pico, entao larga no pico.
    // Antes era 0,55 x pico — numero escolhido a mao, sem lastro fisico.
    var relLar = c.marchas[0] * c.final;
    var Tnec = (0.97 * c.FgLar * c.roda) / Math.max(1, relLar * 0.92);
    c.rpmLar = c.picoTqRpm;
    for (var rl = 1400; rl <= c.redline * 0.95; rl += 50) {
      var atrL = c.picoTq * (0.06 + 0.09 * Math.min(1, rl / c.redline));
      if (interp(c.curva, rl) - atrL >= Tnec) { c.rpmLar = Math.max(1400, rl); break; }
    }
    // ponto de troca: onde a marcha seguinte entrega mais torque na roda
    c.trocaEm = [];
    for (var g = 0; g < c.marchas.length - 1; g++) {
      var melhor = c.redline * 0.95;
      for (var rpm = c.redline * 0.55; rpm <= c.redline; rpm += 100) {
        var tqAgora = interp(c.curva, rpm) * c.marchas[g];
        var tqDepois = interp(c.curva, rpm * c.marchas[g + 1] / c.marchas[g]) * c.marchas[g + 1];
        if (tqDepois >= tqAgora) { melhor = rpm; break; }
      }
      c.trocaEm.push(Math.min(c.redline * 0.97, Math.max(c.redline * 0.6, melhor)));
    }
    c.trocaEm.push(c.redline * 0.97);

    // ------------------------------------------------------------ estado
    var s = {
      x: 0, v: 0, ax: 0,
      wMotor: 0, wRoda: 0, rpm: 0, rpmVisor: 0,
      marcha: 1, emb: 1, embAlvo: 1, emTroca: 0, trocaPara: 0,
      pedal: 0, cortou: false, nCortes: 0,
      slip: 0, Fx: 0, patinando: false,
      // temperatura POR EIXO (°C): o borrachao esquenta so' o eixo motriz
      tempD: (cfg.pneuJanela && cfg.pneuJanela.tFrio) || 35,
      tempT: (cfg.pneuJanela && cfg.pneuJanela.tFrio) || 35,
      temp: 84, agua: 84, dano: 0, quebrado: false,
      nitroKg: c.nitroKg, nitro: false, nitrosUsados: 0,
      idleI: 0, t: 0,
      carga: 0
    };

    // ------------------------------------------------------------ pneu
    // JANELA DE ADERENCIA DO COMPOSTO (°C): sobe de muFrio em tFrio ate 1,00 em tIdeal,
    // PLATO entre tIdeal e tLimite, e CAI depois (pneu "passa do ponto" e vira sabao).
    // Devolve o fator que multiplica o mu do composto.
    function fatorJanela(T) {
      var j = c.pneuJanela;
      if (!(T > j.tFrio)) return j.muFrio;
      if (T < j.tIdeal) return j.muFrio + (1 - j.muFrio) * (T - j.tFrio) / (j.tIdeal - j.tFrio);
      if (T <= j.tLimite) return 1;
      if (T >= j.tPassado) return j.muPassado;
      return 1 - (1 - j.muPassado) * (T - j.tLimite) / (j.tPassado - j.tLimite);
    }
    // temperatura que manda na aderencia: o eixo motriz (AWD = media dos dois)
    function tempMotriz() {
      if (c.tracao === 'fwd') return s.tempD;
      if (c.tracao === 'awd') return 0.5 * (s.tempD + s.tempT);
      return s.tempT;
    }
    // calor por escorregamento (P = F x v_escorregamento) e convecção pelo ar.
    // So' aquece o(s) eixo(s) motriz(es); o outro eixo so' troca calor com o ar.
    function termicaEixos(dt) {
      var vEsc = Math.abs(s.wRoda * c.roda - s.v);        // velocidade de escorregamento no contato
      var P_diss = Math.abs(s.Fx || 0) * vEsc;            // W: potencia dissipada no pneu
      var j = c.pneuJanela;
      var arref = (j.convBase + j.convVel * s.v) * dt;          // fracao de resfriamento
      var mot = c.tracao;
      if (mot === 'rwd' || mot === 'awd') {
        s.tempT += P_diss * j.kAquec * dt * (mot === 'awd' ? 0.5 : 1) - (s.tempT - j.tAmb) * arref;
      }
      if (mot === 'fwd' || mot === 'awd') {
        s.tempD += P_diss * j.kAquec * dt * (mot === 'awd' ? 0.5 : 1) - (s.tempD - j.tAmb) * arref;
      }
      if (mot === 'rwd') s.tempD -= (s.tempD - j.tAmb) * arref;
      if (mot === 'fwd') s.tempT -= (s.tempT - j.tAmb) * arref;
      s.tempD = Math.max(j.tAmb, Math.min(400, s.tempD));
      s.tempT = Math.max(j.tAmb, Math.min(400, s.tempT));
    }

    function muPneu(slip) {
      var as = Math.abs(slip);
      if (as <= 0.03) return c.mu * Math.min(1, as / 0.010);
      if (as <= 0.12) return c.mu;
      return c.mu - (c.mu - c.mu_liso) * Math.min(1, (as - 0.12) / 0.5);
    }

    function carregaPneu(Fdem, J, dt) {
      var FzEst = c.massa * G * (c.awd ? 1.0 : c.dist_peso);
      var dz = (!c.awd && c.h_cg && c.entre_eixos) ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;
      var Fz = Math.max(0.35 * FzEst, FzEst + dz);
      var Fres = 0.5 * RHO * c.cd * c.area * s.v * s.v + 0.014 * c.massa * G;
      var fJan = fatorJanela(tempMotriz());        // aderencia modulada pela temperatura do eixo motriz
      var Fgrip = muPneu(s.slip) * fJan * Fz;
      var slipAgora = s.v > 0.15 ? (s.wRoda * c.roda - s.v) / s.v : (s.wRoda > 1 ? 1 : 0);
      var patinando = (freadoAgora && Math.abs(Fdem) > 40) ||
                       Math.abs(slipAgora) > c.slip_pico * 1.7;

      s.patinando = false;
      if (Math.abs(Fdem) < 40 && !patinando && s.v < 0.2) {
        s.slip = 0; s.Fx = 0; s.ax = -Fres / c.massa;
        s.v = Math.max(0, s.v + s.ax * dt);
        s.wRoda = s.v / c.roda;
        return;
      }
      if (!patinando && Math.abs(Fdem) <= Fgrip) {
        s.Fx = Fdem;
        s.ax = (Fdem - Fres) / (c.massa + J / (c.roda * c.roda));
        s.v = Math.max(0, s.v + s.ax * dt);
        s.wRoda = s.v / c.roda;
        var FgripPico = muPneu(c.slip_pico) * fJan * Fz;
        s.slip = Math.max(-1, Math.min(1, (Fdem / Math.max(1, FgripPico)) * c.slip_pico));
      } else {
        s.patinando = true;
        var sg = Math.sign(slipAgora) || 1;
        s.Fx = sg * Fgrip;
        s.ax = (s.Fx - Fres) / c.massa;
        s.v = Math.max(0, s.v + s.ax * dt);
        var Jr = Math.max(0.5, J);
        s.wRoda = Math.max(0, s.wRoda + (((Fdem - s.Fx) * c.roda) / Jr) * dt);
        s.slip = Math.max(-1, Math.min(1, (s.wRoda * c.roda - s.v) / Math.max(s.v, 1.0)));
      }
      // FREIO SEGURADO: o eixo motriz patina e o CARRO NAO ANDA enquanto o freio aguenta.
      // Capacidade do freio = 0,60 g. RWD/FWD: a tracao de UM eixo nao vence o freio, v = 0.
      // AWD: as quatro rodas puxando passam da capacidade do freio e o carro crepia — e' o
      // borrachao de integral de verdade (por isso se faz na caixa d'agua).
      if (freadoAgora) {
        var Ffreio = 0.60 * c.massa * G;
        var sobra = Math.abs(s.Fx) - Ffreio;
        if (sobra > 0 && s.v < 8) { s.ax = sobra / c.massa; s.v += s.ax * dt; }
        else { s.v = 0; s.ax = 0; }
      }
    }

    // ------------------------------------------------------------ passo
    // entrada: { pedal:0..1, nitro:bool, marchaAlvo:null|n (troca pedida), ar:0..1 (arrefecimento) }
    // ---------------------------------------------------------------- passo fixo
    // DEFEITO MEDIDO (16/11): a fisica avancava o dt do QUADRO, e o laco do jogo corta o dt
    // em 0,25 s. Com o render lento (3,4 fps) o carro andava 13 m em 12 s reais. E um passo
    // unico de 16-250 ms com embreagem de ~1.000 N.m oscila (chattering).
    // Agora: acumulador de tempo + passo FIXO de 2 ms. O carro anda o mesmo tanto em 20 e em
    // 60 fps porque a integracao e' por tempo, nao por quadro. Teto de 500 passos por chamada
    // (1 s de simulacao) para nao entrar em espiral de morte se um quadro demorar demais.
    var PASSO_FIXO = 0.002, PASSO_TETO = 500, acumulado = 0, freadoAgora = false;
    function passo(dt, ent) {
      if (!(dt > 0)) dt = 0;
      acumulado += dt;
      var n = 0;
      while (acumulado >= PASSO_FIXO && n < PASSO_TETO) {
        var e = ent;
        if (n > 0 && ent && ent.marchaAlvo) {          // pedido de marcha vale so' uma vez
          e = {}; for (var k in ent) e[k] = ent[k];
          e.marchaAlvo = null;
        }
        passoFixo(PASSO_FIXO, e || {});
        acumulado -= PASSO_FIXO; n++;
      }
      if (n >= PASSO_TETO && acumulado > PASSO_FIXO) acumulado = 0;   // nao acumula divida
      return s;
    }

    function passoFixo(dt, ent) {
      ent = ent || {};
      var ped = Math.max(0, Math.min(1, ent.pedal === undefined ? s.pedal : ent.pedal));
      s.pedal = ped;
      freadoAgora = (ent.freio === undefined ? 0 : ent.freio) > 0.5;
      s.t += dt;

      // troca de marcha pedida: abre embreagem, corta torque, fecha de novo
      if (ent.marchaAlvo && ent.marchaAlvo !== s.marcha && s.emTroca <= 0) {
        var alvo = Math.max(1, Math.min(c.marchas.length, ent.marchaAlvo));
        s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);   // tempo de sincronizacao
        s.emTrocaMax = s.emTroca;
        s.trocaPara = alvo;
      }
      if (s.emTroca > 0) {
        s.emTroca -= dt;
        s.embAlvo = 0;
        if (s.emTroca <= 0) { s.marcha = s.trocaPara; s.embAlvo = 1; }
      } else {
        s.embAlvo = s.marcha > 0 ? 1 : 0;
      }
      // EMBREAGEM AUTOMATICA DE LARGADA ('auto'): e' o pe do motorista.
      // Embreagem com capacidade fixa e' fisicamente correta e mata o motor: se a
      // capacidade (1,35x o torque de pico) passar do que o motor entrega naquele giro,
      // a embreagem arrasta o virabrequim para baixo em meio segundo. O que um piloto
      // faz e' modular: manter o giro no pico de torque enquanto a embreagem escorrega.
      // Aqui o atuador e' a fracao de engate, com realimentacao pelo giro.
      if (ent.emb === 'auto') {
        // Embreagem BINARIA no comando, mas com o torque controlado abaixo (Ttir): é assim
        // que o pé do piloto funciona — pedal solto até pegar giro, e daí o que o pneu aceita.
        // MEDIDO (15/11, traco.js): os controladores proporcionais criavam impasse — a
        // embreagem limitava a forca, o motor nao subia de giro, e o controlador lia
        // "giro baixo" e abria mais. Resultado: 61% de engate preso na 1a e 2 s parado.
        // Por isso aqui NAO ha realimentacao de giro: quem segura o motor no giro de largada
        // e' o limite de torque do pneu, que sobe e desce com a transferencia de peso.
        // MEDIDO (16/11): o limiar 0,55 x pico era constante de mao — trocado por c.rpmLar,
        // que vem do pneu e da relacao (ver fabrica).
        if (s.rpm < 1300 || s.emTroca > 0) s.embAlvo = 0;
        else s.embAlvo = 1;
      }
      // embreagem comandada de fora (largada): 0 = pedal no fundo, motor solto para pegar giro
      if (typeof ent.emb === 'number') s.embAlvo = Math.max(0, Math.min(1, ent.emb));
      var rel = c.marchas[s.marcha - 1] * c.final;

      s.rpm = Math.max(0, s.wMotor * 60 / TAU);
      // ATRITO INTERNO proporcional ao MOTOR, nao um numero absoluto. Com o valor fixo
      // da bancada (16 + 0,019*rpm) um motor pequeno perdia metade do torque: a 6.000 rpm
      // eram 130 Nm de atrito contra 256 Nm de motor. Num V8 de 640 Nm isso e' 19% e
      // passava despercebido. Aqui: 6% do pico na lenta, 15% no corte.
      var atrito = c.picoTq * (0.06 + 0.09 * Math.min(1, s.rpm / c.redline)) +
                   (s.quebrado ? 140 + 0.05 * s.rpm : 0);

      var T = interp(c.curva, s.rpm) * Math.pow(ped, 1.15) * (1 - s.dano * 0.004);
      if (s.quebrado) T = 0;

      // nitro: potencia extra / velocidade angular (empurra mais em giro baixo)
      s.nitro = !!ent.nitro && ped > 0.85 && s.nitroKg > 0.01 && !s.quebrado;
      if (s.nitro) {
        T += c.nitroW / Math.max(90, s.rpm * TAU / 60);
        s.nitroKg = Math.max(0, s.nitroKg - dt * 0.11);
        s.nitrosUsados = 1;
      }

      // corte de giro com histerese (150 rpm: o ponteiro senta no limite, como num carro)
      if (s.cortou) {
        if (s.rpm > c.redline - 150) T = 0;
        else s.cortou = false;
      } else if (s.rpm >= c.redline) {
        s.cortou = true; T = 0; s.nCortes++;
      }
      if (s.emTroca > 0) T = 0;

      // marcha lenta (valvula com integral): segura o motor vivo e faz o carro sair sozinho
      if (ped < 0.06) {
        var falta = 850 - s.rpm;
        s.idleI = Math.max(0, Math.min(120, s.idleI + falta * dt * 60));
        T += Math.min(140, s.idleI + Math.max(0, falta) * 1.8);
      } else s.idleI = Math.max(0, s.idleI - dt * 200);

      // engate da embreagem anda no tempo: soltar de uma vez nao aplica a capacidade toda
      var taxa = s.emb > s.embAlvo ? 1 / 0.20 : 1 / 0.06;
      s.emb += Math.max(-taxa * dt, Math.min(taxa * dt, s.embAlvo - s.emb));
      s.emb = Math.max(0, Math.min(1, s.emb));
      var cap = c.Tcap * s.emb * (s.emTroca > 0 ? 0 : 1);

      var dw = s.wMotor - s.wRoda * rel;
      var neto = T - atrito;

      // ---- LIMITE DO PNEU NA LARGADA (torque de embreagem que a roda aceita)
      // MEDIDO (16/11, bancada/prontidao.js, entrada do jogo): com o jogador gripando na
      // arvore, o motor chegava ao verde a 6.462 rpm (EJ25) e a embreagem despejava esse
      // torque no pneu: a roda ia ao slip 1,00, o mu caia 22% e a forca travava em 7,9 kN
      // durante 2 s (o pneu aceita 10,7 kN). O carro largava com Fx/Fgrip = 0,78 e o motor
      // nunca descia ao pico — 60 ft em 3,56 s, onde um 16 s de rua faz 2,5 s.
      // Aqui: enquanto a 1a escorrega saindo do zero, a embreagem transmite no maximo o que
      // o pneu aceita (0,97 do limite, com a transferencia de peso do instante). Acima disto
      // so' se perde forca. Fora dessa janela nada muda: patinar de proposito continua sendo
      // consequencia do pe' do jogador.
      var lar = rel > 0 && s.marcha === 1 && s.v < 12;
      var Ttir = 1e9;
      if (lar) {
        var FzLbase = c.massa * G * (c.awd ? 1.0 : c.dist_peso);
        var FzL = FzLbase + ((!c.awd && c.h_cg && c.entre_eixos) ? c.massa * s.ax * c.h_cg / c.entre_eixos : 0);
        FzL = Math.max(0.35 * FzLbase, FzL);
        Ttir = (0.97 * c.mu * FzL * c.roda) / (rel * 0.92);
      }

      var travada = false, escorregando = false;
      if (rel > 0 && cap > 0) {
        // Criterio de travamento por FOLGA DE GIRO, nao por sincronizacao em 1 passo.
        // MEDIDO (16/11): com Tsinc = dw*I/dt o engate exigia fechar a diferenca em 2 ms
        // (|dw| < 3 rad/s) e, na largada, a embreagem alternava trava/escorrega a cada passo
        // — 20 Hz de "ponto morto": o carro andava a 10,9 m/s com Fx = 0 alternando com
        // 9,5 kN. 8 rad/s (~76 rpm) e' a folga de compliance do semi-eixo: dentro dela, o
        // torque de sincronizacao e' desprezivel (0,5*I*dw^2 = 7 J) e travar e' o correto.
        if (Math.abs(dw) <= 8 && Math.abs(neto) <= cap) travada = true; else escorregando = true;
      }

      if (travada) {
        var Tclt = Math.max(-cap, Math.min(cap, neto));
        // travado, mas nunca acima do que o pneu aceita na largada (o excedente vira
        // patinacao do pneu, que e' o que aconteceria de verdade)
        if (lar && Tclt > Ttir) Tclt = Ttir;
        var J = c.I_roda + c.I_motor * rel * rel;
        carregaPneu((Tclt * rel * 0.92) / c.roda, J, dt);
        s.wMotor = s.wRoda * rel;
      } else {
        var crepe = escorregando && ped < 0.06 && s.rpm < 1000 && dw > 0;
        // MEDIDO (15/11): usar a CAPACIDADE (cap * sinal) derrubava o motor no tranco — e,
        // para evitar isso, os controladores anteriores abriam a embreagem, criando impasse
        // (embreagem limita -> motor nao sobe -> controlador abre mais).
        // Um piloto solta o pe NA MEDIDA: transmite o que o motor TEM naquele giro.
        // Com Tclt = min(cap, neto) o motor mantem o giro e o carro recebe o torque maximo;
        // quando a roda alcanca o motor, dw vai a zero e a embreagem trava sozinha.
        // MEDIDO (16/11): por isso o motor NUNCA descia do giro em que engatou — o carro
        // largava a 6.462 rpm (175 Nm) em vez de 4.100 rpm (256 Nm). Agora, na janela de
        // largada: motor acima do giro de largada => embreagem puxa o torque do pneu (que e'
        // mais do que o motor entrega naquele giro) e o motor DESCE ate' o giro de largada;
        // motor abaixo => transmite o que ele tem, segurando o giro (nao mata o motor).
        var alvoC = neto;
        if (lar) alvoC = s.rpm > c.rpmLar ? Ttir : Math.min(neto, Ttir);
        // sinal do atrito pela diferenca de giro: com a roda ACIMA do motor (dw < 0) o que
        // existe e' freio-motor, nao zero. MEDIDO (16/11): devolver 0 nesse caso deixava o
        // carro em ponto morto no fim da 1a — EJ25 andava 1,4 s a 10,9 m/s sem forca nenhuma
        // (Fx = 0, ax -0,17) antes de voltar a puxar.
        var Tclt2 = escorregando
          ? (dw > 0 ? Math.min(cap, Math.max(0, alvoC)) : -Math.min(cap, Math.max(0, -neto)))
          : 0;
        s.wMotor += ((T - Tclt2 - atrito) / c.I_motor) * dt;
        s.wMotor = Math.max(0, s.wMotor);
        if (rel > 0) carregaPneu((Tclt2 * rel * 0.92) / c.roda, c.I_roda, dt);
        else {
          var Fres0 = 0.5 * RHO * c.cd * c.area * s.v * s.v + 0.014 * c.massa * G;
          s.ax = -Fres0 / c.massa;
          s.v = Math.max(0, s.v + s.ax * dt);
          s.wRoda = s.v / c.roda;
          s.patinando = false;
        }
      }
      termicaEixos(dt);              // calor do escorregamento + conveccao, por eixo
      s.rpm = Math.max(0, s.wMotor * 60 / TAU);
      // ponteiro tem massa: filtro de 160 ms (instrumento real nao segue o vaivem do corte)
      s.rpmVisor += (s.rpm - s.rpmVisor) * Math.min(1, dt / 0.16);

      s.x += s.v * dt;

      // ---- temperatura: sobe com potencia queimada, cai com o ar passando no radiador
      var potKw = Math.max(0, T) * s.rpm * TAU / 60 / 1000;
      var alvoTemp = 82 + potKw * 0.055 + (s.patinando ? 0 : 0);
      var arref = 1 + (ent.ar === undefined ? Math.min(1, s.v / 45) : ent.ar) * 1.5;
      s.temp += ((alvoTemp / arref) - s.temp) * Math.min(1, dt * 0.35) * 1.2;
      s.temp = Math.min(150, s.temp);
      if (s.temp > 118) {
        s.dano = Math.min(100, s.dano + (s.temp - 118) * dt * 0.5);
        if (s.dano >= 100 && !s.quebrado) { s.quebrado = true; }
      } else if (s.dano > 0) s.dano = Math.max(0, s.dano - dt * 0.6);

      return s;
    }

    function reinicia() {
      s.x = 0; s.v = 0; s.ax = 0; s.wMotor = 850 * TAU / 60; s.wRoda = 0; s.rpm = 850; s.rpmVisor = 850;
      s.marcha = 1; s.emb = 1; s.embAlvo = 1; s.emTroca = 0; s.pedal = 0; s.cortou = false;
      s.slip = 0; s.Fx = 0; s.patinando = false; s.temp = 84; s.dano = 0; s.quebrado = false;
      s.nitroKg = c.nitroKg; s.idleI = 0; s.t = 0;
    }

    // marcha recomendada: a mais baixa que nao passa do ponto de troca
    function marchaIdeal() {
      for (var g = 1; g < c.marchas.length; g++) {
        if (s.rpm < c.redline * 0.72) return g;
      }
      return c.marchas.length;
    }

    return {
      cfg: c, s: s, passo: passo, reinicia: reinicia, marchaIdeal: marchaIdeal,
      // ESTADO DO PNEU para a tela: temperatura por eixo (°C), mu ja modulado e a janela do
      // composto para desenhar (frio -> platô -> passado do ponto).
      estadoPneu: function () {
        var f = fatorJanela(tempMotriz());
        return {
          tempDianteira: +s.tempD.toFixed(1),
          tempTraseira: +s.tempT.toFixed(1),
          tempMotriz: +tempMotriz().toFixed(1),
          mu: +(c.mu * f).toFixed(3),
          muNominal: c.mu,
          fatorJanela: +f.toFixed(3),
          tracao: c.tracao,
          janela: { tAmb: c.pneuJanela.tAmb, tFrio: c.pneuJanela.tFrio,
                    tIdeal: c.pneuJanela.tIdeal, tLimite: c.pneuJanela.tLimite,
                    tPassado: c.pneuJanela.tPassado,
                    muFrio: c.pneuJanela.muFrio, muPassado: c.pneuJanela.muPassado },
          esquentando: s.tempD > c.pneuJanela.tAmb + 1 || s.tempT > c.pneuJanela.tAmb + 1
        };
      },
      get kmh() { return s.v * 3.6; },
      get marcha() { return s.marcha; }
    };
  }

  return {
    cria: cria, interp: interp, pico: pico, potPico: potPico, CAIXAS: CAIXAS
  };
})();
