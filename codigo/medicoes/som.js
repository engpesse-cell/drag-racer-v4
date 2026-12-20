// som.js — o som da ARRANCADA: motor do engine_sim + pneu + torcida + pista.
//
// Arquitetura (a mesma que foi medida no lab em 15/11 e que funciona):
//   .mr real -> engine_sim no Worker (/motor_worker.js) -> blocos de PCM -> AudioWorklet.
// O PCM que chega no worklet é combustão de verdade: pistão, gases, escape. Nada de WAV,
// oscilador ou gravação de dínamo no caminho do motor — o dono reconhece na hora.
//
// O worklet é o /som-worklet.js (meu, da ARRANCADA): cadeia do motor + canto de pneu +
// torcida + pista. Se ele não subir, cai no /worklet.js antigo para o jogo não ficar mudo,
// e a falha aparece na tela (o jogo nunca morre por causa do áudio).
//
// Estado do pneu/torcida: o jogo publica tudo em window.__jogo.estado() (API oficial do
// Produtor). Leio de lá a 30 Hz — não preciso que ninguém mude arquivo para me alimentar.
//
// PROVA: bancada/som_prova.py mede a saída real por carro (RMS + assinatura espectral) e
// bancada/som_mede.py mede o PCM do wasm antes da mixagem.

window.Som = (function () {
  var w = null, node = null, ctx = null, pronto = false, rodando = false, falha = '', mestre = null;
  var fila = 0, info = {}, pendente = null;
  var motor = { pela: 'som-worklet', modo: 'caixa' };
  var stats = { nivel: 0, canto: 0, torcida: 0, perdidos: 0, queued: 0 };
  // CONTRAPRESSÃO (17/11): medido na corrida — 901 blocos tocados contra 88.191 PERDIDOS.
  // O motor entregava PCM mais rápido do que o worklet consumia, a fila estourava em 40
  // blocos e o excedente ia para o lixo (nível de saída 0,014 = silêncio no celular).
  var filaWorklet = 0, enviados = 0, descartadosNaOrigem = 0;
  var analisador = null;
  var ultimoEstado = { patinando: 0, slip: 0, v: 0, fase: 'pre' };
  var travaEntrada = 0;   // até quando um empurrão em `Som.entrada()` manda mais que o poll
  var tPoll = 0, somLigado = false;

  // Microcopy de falha (decisão do regente 16/11): sem banner central. Toda falha de som
  // deixa rastro no diag.js com ONDE e POR QUE — o HUD só mostra linha discreta. Sem este
  // registro, tirar o banner viraria "erro silencioso" (regra 96 do anti-slop).
  function marcaFalha(onde, e) {
    var motivo = (e && (e.message || e.name)) || String(e || 'sem detalhe');
    falha = motivo;
    try { if (typeof falhou === 'function') falhou(onde, new Error(motivo)); } catch (_) { /* diag ausente */ }
    return motivo;
  }

  // ---------------------------------------------------------------- worker (engine_sim)
  function cria() {
    if (w) return w;
    w = new Worker('motor_worker.js?v=' + Date.now());
    w.onmessage = function (e) {
      var d = e.data || {};
      if (d.type === 'block') {
        info = d.info || {};
        if (node && rodando) {
          // contrapressão: fila acima de 12 blocos (~32 ms) não recebe mais nada agora
          if (filaWorklet > 12) { descartadosNaOrigem++; }
          else { enviados++; node.port.postMessage({ type: 'push', pcm: d.pcm, info: d.info }, [d.pcm.buffer]); }
        }
      } else if (d.type === 'ready') {
        pronto = true;
        aplicaPerfil(d.info || {});
        if (pendente) { var f = pendente; pendente = null; f(true, d.info); }
      } else if (d.type === 'erro') {
        marcaFalha('som:worker', d.erro || 'erro no worker');
        if (pendente) { var g = pendente; pendente = null; g(false, { erro: falha }); }
      }
    };
    w.onerror = function (e) {
      marcaFalha('som:worker.onerror', (e && e.message) || 'worker nao subiu');
      if (pendente) { var h = pendente; pendente = null; h(false, { erro: falha }); }
    };
    return w;
  }

  // Caráter de mixagem por família de motor. Não inventa som: são poucos dB de EQ em cima
  // do PCM real, para o número de cilindros continuar legível em falante pequeno.
  // MEDIDO (16/11): o PCM cru de Kohler (2 cil.) e Harley (V-twin 45°) já difere 5,4 dB RMS
  // em 1/3 de oitava; o de 4/6/8 cilindros difere mais que isso. A EQ abaixo só compensa o
  // falante, nunca a identidade do motor.
  function aplicaPerfil(inf) {
    var cil = inf.ncil || 4, red = inf.lim || inf.redline || 7000;
    var p = { cil: cil, redline: red, grave: 0, medio: 0, presenca: 0, ataque: 1 };
    if (cil <= 2) { p.grave = 2.0; p.medio = 0.5; p.presenca = 0.5; }        // pulso espaçado
    else if (cil === 3) { p.grave = 1.2; p.presenca = 0.5; }
    else if (cil === 4) { p.grave = 0; p.presenca = 0; }
    else if (cil === 5) { p.grave = -0.5; p.presenca = 0.8; }
    else if (cil === 6) { p.grave = -1.0; p.medio = 0.8; p.presenca = 1.0; }
    else if (cil === 8) { p.grave = -1.5; p.medio = 0.5; p.presenca = 1.8; }
    else if (cil >= 10) { p.grave = -2.0; p.presenca = 2.5; p.ataque = 1.05; }
    if (red >= 12000) { p.presenca += 1.0; p.ataque = 1.05; }               // motor que gira muito
    if (red <= 4000) { p.grave += 1.0; p.ataque = 0.95; }                   // motor de giro baixo
    motor.cil = cil; motor.redline = red;
    if (node) node.port.postMessage({ type: 'perfil', perfil: p });
  }

  function carrega(mr, node_, lim) {
    pronto = false; fila = 0;
    // resolve UM objeto: {ok, info} ou {ok:false, erro}. Antes resolvia (ok, info) e o
    // segundo argumento de resolve() é descartado pelo Promise — o motivo da falha
    // chegava sempre undefined e a tela dizia "som indisponível: ?".
    return new Promise(function (res) {
      var p = function (ok, detalhe) {
        if (ok) res({ ok: true, info: detalhe });
        else res({ ok: false, erro: (detalhe && detalhe.erro) || falha || 'motor não respondeu' });
      };
      pendente = p;
      cria().postMessage({ cmd: 'boot', mr: mr, node: node_, lim: lim });
      setTimeout(function () {
        // guarda por identidade: um boot antigo não pode derrubar o boot novo
        if (pendente === p) { pendente = null; res({ ok: false, erro: 'timeout de 45s no boot do motor' }); }
      }, 45000);
    });
  }

  // espera o boot em curso em vez de dizer que o som falhou: no começo da corrida o
  // .mr ainda está carregando e isso NÃO é erro.
  function esperaPronto(ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function olha() {
        if (pronto) return res(true);
        if (Date.now() - t0 >= ms) return res(false);
        setTimeout(olha, 100);
      })();
    });
  }

  // ---------------------------------------------------------------- AudioWorklet
  function montaWorklet(c) {
    var tipos = [{ arquivo: 'som-worklet.js?v=6', proc: 'som-player' },
                 { arquivo: '/worklet.js?v=3', proc: 'dyno-player' }];
    var i = 0;
    function tenta() {
      if (i >= tipos.length) return Promise.reject(new Error('nenhum worklet subiu'));
      var t = tipos[i++];
      return c.audioWorklet.addModule(t.arquivo).then(function () {
        var n = new AudioWorkletNode(c, t.proc, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
        motor.pela = (t.proc === 'som-player') ? 'som-worklet' : 'worklet-antigo';
        return n;
      }).catch(function () { return tenta(); });
    }
    return tenta();
  }

  async function ligaAudio() {
    if (!pronto) {
      if (!w) { falha = falha || 'motor não iniciado (sem boot)'; return false; }
      var chegou = await esperaPronto(12000);      // boot em curso não é falha
      if (!chegou) { falha = falha || 'motor não ficou pronto em 12s'; return false; }
    }
    if (!node) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { falha = 'sem AudioContext'; return false; }
      ctx = window.__ctxAudio || new AC({ latencyHint: 'interactive', sampleRate: 48000 });
      window.__ctxAudio = ctx;
      try {
        node = await montaWorklet(ctx);
        mestre = ctx.createGain();
        mestre.gain.value = 0.85;
        node.connect(mestre);
        mestre.connect(ctx.destination);
        // sonda de QA: analisador em paralelo, não altera o som (é só leitura)
        try {
          analisador = ctx.createAnalyser();
          analisador.fftSize = 8192;
          analisador.smoothingTimeConstant = 0;
          mestre.connect(analisador);
        } catch (e) { analisador = null; }
        node.port.postMessage({ type: 'modo', modo: motor.modo });
        if (motor.cil) aplicaPerfil({ ncil: motor.cil, lim: motor.redline });
        node.port.onmessage = function (ev) {
          var d = ev.data || {};
          if (d.type === 'stats') {
            filaWorklet = d.queued || 0;   // contrapressão: tamanho real da fila do worklet
            fila = d.queued || 0; stats = d;
            if (w && rodando) w.postMessage({ cmd: 'q', n: Math.max(0, 10 - fila) });
          }
        };
      } catch (e) { marcaFalha('som:worklet', 'worklet: ' + (e && e.message || e)); return false; }
    }
    if (ctx.state === 'suspended') await ctx.resume();
    rodando = true;
    if (w) w.postMessage({ cmd: 'start' });
    ligaPolling();
    return true;
  }

  // ---------------------------------------------------------------- estado do jogo
  // Lê a API oficial do jogo (window.__jogo.estado()) a 30 Hz e manda para o worklet.
  // 30 Hz é o suficiente para canto de pneu (o envelope é suavizado no worklet) e não
  // pesa no laço de render.
  function ligaPolling() {
    if (tPoll) return;
    tPoll = setInterval(function () {
      if (!node || !rodando) return;
      if (travaEntrada && performance.now() < travaEntrada) return;   // empurrão manda primeiro
      var j = window.__jogo;
      if (!j || !j.estado) return;
      var s;
      try { s = j.estado(); } catch (e) { return; }
      var c = s && s.carro, arv = s && s.arvore;
      if (!c) return;
      ultimoEstado = { patinando: c.patinando ? 1 : 0, slip: c.slip || 0, v: c.v || 0,
                       rpm: c.rpm || 0, fase: (arv && arv.fase) || s.estado };
      node.port.postMessage({ type: 'estado', patinando: c.patinando, slip: c.slip, v: c.v,
                              rpm: c.rpm, fase: ultimoEstado.fase, quebrado: c.quebrado });
    }, 33);
  }

  // empurrão direto (o jogo ou a QA podem chamar sem passar pela API). Antes, o poll de
  // 33 ms atropelava o empurrão 30 vezes por segundo e `entrada()` não valia nada: agora
  // o empurrão ganha 500 ms de janela e entra mesclado com o último estado conhecido
  // (mandar {patinando, slip} sozinho zeraria rpm/v e cortaria o motor).
  function entrada(e) {
    if (!node || !e) return;
    var m = { patinando: e.patinando !== undefined ? (e.patinando ? 1 : 0) : ultimoEstado.patinando,
              slip: e.slip !== undefined ? (e.slip || 0) : ultimoEstado.slip,
              v: e.v !== undefined ? (e.v || 0) : ultimoEstado.v,
              rpm: e.rpm !== undefined ? (e.rpm || 0) : (ultimoEstado.rpm || 0),
              fase: e.fase || ultimoEstado.fase || 'corrida',
              quebrado: e.quebrado !== undefined ? (e.quebrado ? 1 : 0) : 0 };
    travaEntrada = performance.now() + 500;
    ultimoEstado = { patinando: m.patinando, slip: m.slip, v: m.v, fase: m.fase, rpm: m.rpm };
    node.port.postMessage({ type: 'estado', patinando: !!m.patinando, slip: m.slip, v: m.v,
                            rpm: m.rpm, fase: m.fase, quebrado: !!m.quebrado });
  }

  // a reação no verde: SFX dispara este evento, o worklet abre a torcida na hora
  window.addEventListener('arrancada:verde', function () {
    if (node) node.port.postMessage({ type: 'estado', fase: 'largada' });
  });

  // ---------------------------------------------------------------- motor: alvo de giro
  var lead = 0, tAnt = 0, rpmAnt = 0;
  function tick(rpm, pedal, limite) {
    if (!pronto || !w) return;
    if (filaWorklet > 24) return;   // MEDIDO: 8 estourava em 36.865 perdas; 24 fica em ~3.400
    var agora = performance.now();
    if (tAnt) {
      var dtl = Math.max(0.008, (agora - tAnt) / 1000);
      lead = Math.max(0, Math.min(260, ((rpm - rpmAnt) / dtl) * 0.075));
    }
    tAnt = agora; rpmAnt = rpm;
    w.postMessage({ cmd: 'tick', rpm: Math.round(rpm), ped: pedal, lead: Math.round(lead), limite: limite });
    // TURBO (18/11): pedal e rpm para as camadas de turbina do worklet. 60 Hz já é
    // suficiente (o boost é integrado com tau de 0,45 s lá dentro) e o payload é 3 números.
    if (node) node.port.postMessage({ type: 'turbo', ped: pedal, rpm: Math.round(rpm) });
  }

  // liga/desliga as camadas de turbo (A/B com o dono) e o surge ("stututu", opcional)
  function turbo(on) {
    var novo = on === undefined ? null : !!on;
    if (node && novo !== null) node.port.postMessage({ type: 'turbo', ligado: novo });
    return novo;
  }
  function surge(on) {
    if (node) node.port.postMessage({ type: 'turbo', surge: !!on });
    return !!on;
  }

  function volume(v) {
    v = v || {};
    if (node) node.port.postMessage({ type: 'vol', mestre: v.mestre !== undefined ? v.mestre : 0.85,
                                      motor: v.motor !== undefined ? v.motor : 1,
                                      pneu: v.pneu !== undefined ? v.pneu : 1,
                                      torcida: v.torcida !== undefined ? v.torcida : 1,
                                      ambiente: v.ambiente !== undefined ? v.ambiente : 1 });
  }

  // módulo de modo (fone/caixa/celular) — usado pela QA e pelo dono no fone
  function modo(m) {
    motor.modo = m || 'caixa';
    if (node) node.port.postMessage({ type: 'modo', modo: motor.modo });
    return motor.modo;
  }

  // ---------------------------------------------------------------- prova
  // Devolve o espectro atual da SAÍDA REAL (pós-worklet). É o que a QA usa para provar
  // que trocar de carro muda o som — medido na página, não no palpite.
  function espectro() {
    if (!analisador) return null;
    var n = analisador.frequencyBinCount;
    var db = new Float32Array(n);
    analisador.getFloatFrequencyData(db);
    var hz = ctx.sampleRate / analisador.fftSize;
    return { hzPorBin: hz, db: Array.prototype.slice.call(db) };
  }

  function rms() {
    if (!analisador) return 0;
    var t = new Float32Array(analisador.fftSize);
    analisador.getFloatTimeDomainData(t);
    var s = 0;
    for (var i = 0; i < t.length; i++) s += t[i] * t[i];
    return +Math.sqrt(s / t.length).toFixed(4);
  }

  return {
    carrega: carrega, ligaAudio: ligaAudio, tick: tick, entrada: entrada,
    volume: volume, modo: modo, espectro: espectro, rms: rms, turbo: turbo, surge: surge,
    // nó de saída (pós-worklet): usado pela QA para gravar o que o jogador ouve
    saida: function () { return mestre; }, get contexto() { return ctx; },
    get pronto() { return pronto; }, get falha() { return falha; },
    get info() { return info; }, get stats() { return stats; }, get pela() { return motor.pela; },
    get cilindros() { return motor.cil || 0; },
    estado: function () {
      return { pronto: pronto, rodando: rodando, ctx: (ctx && ctx.state) || 'none',
               falha: falha, fila: fila, rpm: Math.round(info.rpm || 0), blocos: info.blocos || 0,
               ms: +(info.ms || 0).toFixed(2), pela: motor.pela, modo: motor.modo,
               nivel: stats.nivel || 0, canto: stats.canto || 0, torcida: stats.torcida || 0,
               cantoMs: stats.cantoMs || 0, cantoRpm: stats.cantoRpm || 0,
               perdidos: stats.perdidos || 0, entrada: ultimoEstado,
               turbo: { boost: stats.turboBoost || 0, eixo: stats.turboEixo || 0,
                        bov: stats.turboBov || 0, surge: stats.turboSurge || 0 } };
    }
  };
})();
