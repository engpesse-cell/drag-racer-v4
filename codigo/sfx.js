// sfx.js — sons de interface do jogo. Sintetizados, sem arquivo de áudio.
//
// Por que sintetizar: (1) não depende de asset de terceiro, (2) tempo de resposta zero
// (o som nasce no mesmo quadro do clique), (3) o timbre fica coerente com o resto —
// metal e plástico seco, nada de "ding" de template.
//
// O que existe: clique, hover, confirmar, negar/erro, abrir painel, fechar painel,
// dinheiro entrando, troca de marcha (mecânico, no jogo), árvore de largada (bipe curto),
// e o whoosh de corte de câmera. O motor NÃO está aqui: ele vem do engine_sim.

  // GUARDA (17/11): hud.js/sfx.js chamavam falhou() assumindo window.falhou do diag.js.
  // No log do dono isso virou "Can't find variable: falhou" 9 vezes. Fallback local agora.
  var falhou = (typeof window !== 'undefined' && typeof window.falhou === 'function')
    ? window.falhou
    : function (onde, e) { try { console.warn('[arrancada] falhou em ' + onde + ': ' + ((e && e.message) || e)); } catch (_) {} };

window.SFX = (function () {
  var ctx = null, master = null, ligado = true, volume = 0.55;
  var ultimoHover = 0;
  var analisador = null;

  function garante() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = window.__ctxAudio || new AC({ latencyHint: 'interactive' });
    window.__ctxAudio = ctx;                 // compartilha com o worklet do motor
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    // sonda de QA: mede a própria saída da interface/árvore sem mudar o som
    try {
      analisador = ctx.createAnalyser();
      analisador.fftSize = 2048;
      master.connect(analisador);
    } catch (e) { analisador = null; }
    return ctx;
  }

  function acorda() {
    var c = garante();
    if (c && c.state === 'suspended' && c.resume) {
      try { var r = c.resume(); if (r && r.catch) r.catch(function () {}); } catch (e) { /* offline */ }
    }
    return c;
  }

  // envelope + oscilador com varredura de frequência
  function tom(o) {
    if (!ligado) return;
    var c = acorda(); if (!c) return;
    var t0 = c.currentTime + (o.atraso || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = o.tipo || 'triangle';
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.dur || 0.1));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol || 0.18), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.1));
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + (o.dur || 0.1) + 0.02);
  }

  // ruído filtrado (clique de plástico, mecânica seca)
  function ruido(o) {
    if (!ligado) return;
    var c = acorda(); if (!c) return;
    var dur = o.dur || 0.06, n = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, n, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.decay || 2.2);
    var src = c.createBufferSource(); src.buffer = buf;
    var bp = c.createBiquadFilter();
    bp.type = o.filtro || 'bandpass';
    bp.frequency.value = o.hz || 1800;
    bp.Q.value = o.q || 1.1;
    var g = c.createGain(); g.gain.value = o.vol || 0.13;
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(c.currentTime + (o.atraso || 0));
  }

  // ---------------------------------------------------------------- sons
  var SONS = {
    clique: function () { ruido({ hz: 2400, q: 1.6, dur: 0.045, vol: 0.15, decay: 3 });
                          tom({ tipo: 'triangle', f0: 620, f1: 380, dur: 0.055, vol: 0.10 }); },
    hover:  function () { ruido({ hz: 3400, q: 2.2, dur: 0.022, vol: 0.055, decay: 4 }); },
    confirmar: function () { tom({ tipo: 'triangle', f0: 520, dur: 0.09, vol: 0.14 });
                             tom({ tipo: 'triangle', f0: 780, dur: 0.13, vol: 0.12, atraso: 0.07 }); },
    negar:  function () { tom({ tipo: 'square', f0: 190, f1: 120, dur: 0.16, vol: 0.10 });
                          ruido({ hz: 900, q: 0.9, dur: 0.10, vol: 0.07 }); },
    abrir:  function () { tom({ tipo: 'sine', f0: 300, f1: 620, dur: 0.13, vol: 0.11 }); },
    fechar: function () { tom({ tipo: 'sine', f0: 560, f1: 260, dur: 0.13, vol: 0.10 }); },
    dinheiro: function () { tom({ tipo: 'triangle', f0: 880, dur: 0.07, vol: 0.10 });
                            tom({ tipo: 'triangle', f0: 1180, dur: 0.10, vol: 0.09, atraso: 0.06 });
                            tom({ tipo: 'triangle', f0: 1570, dur: 0.14, vol: 0.07, atraso: 0.12 }); },
    marcha: function () { ruido({ hz: 620, q: 0.8, dur: 0.07, vol: 0.10, decay: 4 });
                          tom({ tipo: 'square', f0: 140, f1: 90, dur: 0.05, vol: 0.06 }); },
    arvore: function () {
      // Árvore de largada: lâmpada âmbar. Tem de cortar o motor sem virar música —
      // relé fechando (clique seco) + bipe curto e agudo.
      ruido({ hz: 2400, q: 2.4, dur: 0.010, vol: 0.16, decay: 5 });
      tom({ tipo: 'square', f0: 1050, dur: 0.058, vol: 0.22 });
      tom({ tipo: 'triangle', f0: 2100, dur: 0.030, vol: 0.09, atraso: 0.004 });
    },
    verde: function () {
      // VERDE — a reação: baque grave (embreagem caindo), bipe de largada e a arquibancada
      // abrindo de uma vez. O motor responde sozinho, pela física do giro.
      tom({ tipo: 'sine', f0: 95, f1: 52, dur: 0.20, vol: 0.26 });
      tom({ tipo: 'square', f0: 1480, dur: 0.075, vol: 0.20 });
      ruido({ hz: 820, q: 0.7, dur: 0.55, vol: 0.10, decay: 1.3, filtro: 'bandpass' });
      ruido({ hz: 2100, q: 0.9, dur: 0.30, vol: 0.055, decay: 1.8, atraso: 0.02 });
      try { window.dispatchEvent(new Event('arrancada:verde')); }
      catch (e) { falhou('evento:verde', e); }  // alguem escuta o semaforo; se o evento falhar, o som ja tocou
    },
    camera: function () { ruido({ hz: 500, q: 0.6, dur: 0.16, vol: 0.09, decay: 1.6, filtro: 'lowpass' }); },
    nitro:  function () { ruido({ hz: 320, q: 0.5, dur: 0.30, vol: 0.11, decay: 1.2, filtro: 'lowpass' }); },
    // LOJA / PREPARAÇÃO (ordem do dono 16/11): compra e instalação. Curtos e discretos,
    // sem música de fundo — tela de texto não tem trilha (regra da casa: som só onde há máquina).
    // comprar = confirmação de crédito saindo: um toque curto e um "metal" de caixa.
    comprar: function () { tom({ tipo: 'triangle', f0: 640, f1: 760, dur: 0.07, vol: 0.11 });
                           ruido({ hz: 2600, q: 1.4, dur: 0.035, vol: 0.07, decay: 3.4, atraso: 0.055 }); },
    // instalar = ferramenta encaixando: ruído seco e um grave curto de peça assentando.
    instalar: function () { ruido({ hz: 900, q: 0.9, dur: 0.055, vol: 0.10, decay: 3.2 });
                            tom({ tipo: 'sine', f0: 420, f1: 300, dur: 0.11, vol: 0.09, atraso: 0.05 }); },
    quebrou: function () { ruido({ hz: 180, q: 0.4, dur: 0.55, vol: 0.20, decay: 1.1, filtro: 'lowpass' });
                           tom({ tipo: 'sawtooth', f0: 120, f1: 40, dur: 0.5, vol: 0.12 }); }
  };

  function toca(nome) {
    if (SONS[nome]) SONS[nome]();
    return !!SONS[nome];
  }

  // ganchos automáticos: qualquer <button> da página já tem som
  function ligaUI() {
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (b && !b.disabled) toca('clique');
    }, true);
    document.addEventListener('pointerover', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (!b || b.disabled) return;
      var agora = performance.now();
      if (agora - ultimoHover < 70) return;      // hover nao vira metralhadora
      ultimoHover = agora;
      toca('hover');
    }, true);
    // navegação por teclado também soa
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') toca('confirmar');
    }, true);
  }

  return {
    toca: toca, ligaUI: ligaUI,
    acorda: acorda,
    // SONDA de medição (QA / laudo): renderiza UM evento em OfflineAudioContext e devolve
    // pico dBFS, RMS, duração audível e centroide. Não muda o som do jogo — a mesma síntese
    // de SONS roda num contexto offline. Foi assim que a loja foi medida (comprar/instalar).
    sonda: function (nome) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !SONS[nome]) return Promise.reject(new Error('evento inexistente: ' + nome));
      var SRs = 48000, oc = new OfflineAudioContext(1, Math.round(SRs * 1.2), SRs);
      var cAnt = ctx, mAnt = master, lAnt = ligado, aAnt = analisador;
      ctx = oc;
      master = oc.createGain(); master.gain.value = volume; master.connect(oc.destination);
      ligado = true; analisador = null;
      var erro = null;
      try { SONS[nome](); } catch (e) { erro = String(e && e.message || e); }
      return oc.startRendering().then(function (buf) {
        ctx = cAnt; master = mAnt; ligado = lAnt; analisador = aAnt;
        if (erro) throw new Error(erro);
        var x = buf.getChannelData(0), pico = 0, sq = 0, ultimo = 0;
        for (var i = 0; i < x.length; i++) {
          var a = Math.abs(x[i]); if (a > pico) pico = a;
          sq += x[i] * x[i];
          if (a > 0.0006) ultimo = i;                       // -64 dBFS: fim audível
        }
        // brilho do evento por cruzamento de zero (ZCR): sem FFT no navegador, o número
        // honesto é a taxa de cruzamentos/s — serve para dizer "clique seco e agudo" sem
        // inventar espectro.
        var cruz = 0;
        for (var j = 1; j <= ultimo; j++) if ((x[j] >= 0) !== (x[j - 1] >= 0)) cruz++;
        var rms = Math.sqrt(sq / x.length);
        return {
          nome: nome,
          durMs: +(ultimo * 1000 / SRs).toFixed(1),
          pico: +pico.toFixed(4),
          picoDBFS: +(20 * Math.log10(pico + 1e-9)).toFixed(1),
          rmsDBFS: +(20 * Math.log10(rms + 1e-9)).toFixed(1),
          zcrHz: ultimo > 0 ? Math.round(cruz * SRs / (2 * ultimo)) : 0,
          clips: pico > 0.999 ? 1 : 0
        };
      });
    },
    // prova: RMS da saída da interface (usada pela QA da árvore/verde)
    nivel: function () {
      if (!analisador) return 0;
      var t = new Float32Array(analisador.fftSize);
      analisador.getFloatTimeDomainData(t);
      var s = 0;
      for (var i = 0; i < t.length; i++) s += t[i] * t[i];
      return +Math.sqrt(s / t.length).toFixed(4);
    },
    get ligado() { return ligado; },
    liga: function (v) { ligado = !!v; return ligado; },
    volume: function (v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; return volume; },
    nomes: function () { return Object.keys(SONS); }
  };
})();
