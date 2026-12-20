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
    // Diferencial: dimensionado pela TRACAO, nao pela velocidade final. A 1a marcha
    // deve usar o motor no limite de aderencia (F = mu * peso no eixo motriz) no pico de
    // torque. Dimensionar pela velocidade maxima teorica deixava a 1a longa (105 km/h de
    // 1a num carro de 226 hp), o motor nunca chegava ao ponto de troca e o carro nao
    // passava da 2a — ET de 20 s onde a rua faz 13.
    var FgripMax = c.mu * c.massa * G * c.dist_peso;
    var rel1 = (FgripMax * c.roda) / Math.max(40, pk.tq * 0.92);
    c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));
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
      temp: 84, agua: 84, dano: 0, quebrado: false,
      nitroKg: c.nitroKg, nitro: false, nitrosUsados: 0,
      idleI: 0, t: 0,
      carga: 0
    };

    // ------------------------------------------------------------ pneu
    function muPneu(slip) {
      var as = Math.abs(slip);
      if (as <= 0.03) return c.mu * Math.min(1, as / 0.010);
      if (as <= 0.12) return c.mu;
      return c.mu - (c.mu - c.mu_liso) * Math.min(1, (as - 0.12) / 0.5);
    }

    function carregaPneu(Fdem, J, dt) {
      var FzEst = c.massa * G * c.dist_peso;
      var dz = c.h_cg && c.entre_eixos ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;
      var Fz = Math.max(0.35 * FzEst, FzEst + dz);
      var Fres = 0.5 * RHO * c.cd * c.area * s.v * s.v + 0.014 * c.massa * G;
      var Fgrip = muPneu(s.slip) * Fz;
      var slipAgora = s.v > 0.15 ? (s.wRoda * c.roda - s.v) / s.v : (s.wRoda > 1 ? 1 : 0);
      var patinando = Math.abs(slipAgora) > c.slip_pico * 1.7;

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
        var FgripPico = c.mu * Fz;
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
    }

    // ------------------------------------------------------------ passo
    // entrada: { pedal:0..1, nitro:bool, marchaAlvo:null|n (troca pedida), ar:0..1 (arrefecimento) }
    function passo(dt, ent) {
      ent = ent || {};
      var ped = Math.max(0, Math.min(1, ent.pedal === undefined ? s.pedal : ent.pedal));
      s.pedal = ped;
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
        // Embreagem BINARIA, como o pe de um piloto: aberta ate o motor pegar giro de
        // largada, cheia depois. Quem evita o tranco NAO e' este controlador — e' o limite
        // de torque mais abaixo, que faz a embreagem transmitir o que o MOTOR tem naquele
        // giro em vez da capacidade dela.
        // MEDIDO (15/11, traco.js): os controladores proporcionais criavam impasse — a
        // embreagem limitava a forca, o motor nao subia de giro, e o controlador lia
        // "giro baixo" e abria mais. Resultado: 61% de engate preso na 1a e 2 s parado.
        var rpmAlvoLar = Math.max(1500, c.picoTqRpm * 0.95);
        if (s.rpm < 1300 || s.emTroca > 0) s.embAlvo = 0;
        else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;
        else s.embAlvo = 0;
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
      var travada = false, escorregando = false;
      if (rel > 0 && cap > 0) {
        var Tsinc = dw * c.I_motor / Math.max(dt, 0.001);
        if (Math.abs(Tsinc) <= cap && Math.abs(neto) <= cap) travada = true; else escorregando = true;
      }

      if (travada) {
        var Tclt = Math.max(-cap, Math.min(cap, neto));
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
        var Tclt2 = escorregando
          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))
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
      get kmh() { return s.v * 3.6; },
      get marcha() { return s.marcha; }
    };
  }

  return {
    cria: cria, interp: interp, pico: pico, potPico: potPico, CAIXAS: CAIXAS
  };
})();
