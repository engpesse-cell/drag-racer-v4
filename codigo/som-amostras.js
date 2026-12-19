// som-amostras.js — MOTOR POR AMOSTRAS PRE-GRAVADAS (dono, 23/11: "e a questao do
// som pre gravado pro jogo ficar leve?").
//
// O que havia: o som do motor era SINTETIZADO ao vivo — engine_sim.wasm no Worker
// mastigando o .mr de 7 MB e um AudioWorklet montando o bloco. No Safari do dono isso
// nao ficava pronto em 12 s e o jogo abria MUDO (log 23/11 16:27: "falhou em som:
// ligaAudio: motor nao ficou pronto em 12s"). Custo de CPU: um nucleo quase inteiro.
//
// O que e' agora: o motor foi renderizado UMA VEZ, fora do jogo, no mesmo .mr
// (04_hayabusa.mr) -> 21 faixas de 1,2 s, 32 kHz mono, cortadas em numero INTEIRO de
// ciclos de 720 graus (o loop fecha sem estalo). No jogo so' existe
// AudioBufferSourceNode em loop + playbackRate. Zero wasm, zero worklet, zero boot:
// o som esta' pronto no mesmo instante em que os 1,5 MB chegam do cache.
(function () {
  'use strict';
  var BASE = '/som/';
  var ESCADA = [1150, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000,
                6500, 7000, 7500, 8000, 8500, 9000, 9500, 10000, 10500, 11000];
  var ctx = null, mestre = null, analisador = null, filtro = null, mix = null;
  var buf = {}, pronto = false, falha = null, rodando = false, tentou = 0;
  var fonte = null, idxAtual = -1, rpmAtual = 0, pedalAtual = 0, vol = 0.85;
  var stats = { trocas: 0, ticks: 0, erro: null };

  // ---------------------------------------------------------------- GRAFO
  // fonte -> ganho -> mix (carga do motor) -> passa-baixa -> mestre -> analisador -> saida
  function grafo() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { falha = 'sem AudioContext'; return null; }
    ctx = new AC({ latencyHint: 'interactive' });
    mix = ctx.createGain(); mix.gain.value = 0.0;
    filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 18000;
    mestre = ctx.createGain(); mestre.gain.value = vol;
    analisador = ctx.createAnalyser(); analisador.fftSize = 2048;
    mix.connect(filtro); filtro.connect(mestre);
    mestre.connect(analisador); analisador.connect(ctx.destination);
    return ctx;
  }

  // ---------------------------------------------------------------- CARGA
  // 21 pedidos em paralelo, 1,5 MB no total; cada faixa entra no seu lugar assim que
  // decodifica. Nada aqui bloqueia o jogo — se ainda nao chegou, o tick so' ignora.
  function carrega() {
    if (pronto || tentou++ > 2) return { ok: pronto, info: { modo: 'amostras', faixas: Object.keys(buf).length } };
    if (!grafo()) return { ok: false, erro: falha };
    var faltam = ESCADA.length, erro = 0;
    ESCADA.forEach(function (rpm) {
      fetch(BASE + 'm' + rpm + '.wav', { cache: 'force-cache' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); }); })
        .then(function (b) { buf[rpm] = b; })
        .catch(function (e) { erro++; falha = 'faixa ' + rpm + ': ' + e.message; })
        .then(function () { if (--faltam === 0) { pronto = erro === 0; tentou = 0; } });
    });
    return { ok: true, info: { modo: 'amostras', carregando: ESCADA.length } };
  }

  // ---------------------------------------------------------------- TROCA
  // Escolhe a faixa mais proxima e mantem a taxa dentro de +-16% (passar disso o motor
  // vira "chiclete"). Trocar de faixa = nova fonte em loop com crossfade de 70 ms.
  function escolhe(rpm) {
    var melhor = -1, d = 1e9;
    for (var i = 0; i < ESCADA.length; i++) {
      var dd = Math.abs(ESCADA[i] - rpm);
      if (dd < d) { d = dd; melhor = i; }
    }
    return melhor;
  }

  function toca(rpm, quando) {
    var i = escolhe(rpm);
    if (i === idxAtual && fonte) {
      var taxa = Math.max(0.5, Math.min(2.2, rpm / ESCADA[idxAtual]));
      fonte.playbackRate.setTargetAtTime(taxa, quando, 0.03);
      return;
    }
    var b = buf[ESCADA[i]];
    if (!b) return;
    var nova = ctx.createBufferSource();
    nova.buffer = b; nova.loop = true;
    nova.playbackRate.value = Math.max(0.5, Math.min(2.2, rpm / ESCADA[i]));
    nova.connect(mix);
    var velha = fonte;
    nova.start(quando);
    mix.gain.setTargetAtTime(0.0, quando, 0.02);        // afunda o mix...
    mix.gain.setTargetAtTime(1.0, quando + 0.07, 0.02); // ...e volta com a nova fonte
    if (velha) { try { velha.stop(quando + 0.09); } catch (e) {} }
    fonte = nova; idxAtual = i; stats.trocas++;
  }

  // ---------------------------------------------------------------- TICK
  // Chamado a cada quadro pelo jogo: rpm do motor e carga (0..1).
  function tick(rpm, pedal) {
    stats.ticks++;
    rpm = Math.max(0, +rpm || 0);
    pedal = Math.max(0, Math.min(1, +pedal || 0));
    rpmAtual = rpm; pedalAtual = pedal;
    if (!pronto || !ctx || ctx.state !== 'running') return;
    if (rpm < 400) { mix.gain.setTargetAtTime(0.0, ctx.currentTime, 0.06); return; }
    toca(rpm, ctx.currentTime);
    // carga: 0,30 solto (motor freio-motor) -> 1,0 acelerando de verdade
    var g = 0.30 + 0.70 * pedal;
    mix.gain.setTargetAtTime(g, ctx.currentTime, 0.05);
    // escape "abre" com a carga: corta o brilho quando esta' solto
    filtro.frequency.setTargetAtTime(2600 + 12000 * pedal, ctx.currentTime, 0.08);
  }

  function ligaAudio() {
    if (!grafo()) return false;
    var p = ctx.state === 'running' ? true : (ctx.resume ? ctx.resume().then(function () { return true; }) : false);
    if (!rodando) {
      rodando = true;
      try { toca(rpmAtual || 1150, ctx.currentTime); mix.gain.setTargetAtTime(0.30, ctx.currentTime, 0.05); } catch (e) {}
    }
    return p;
  }

  function rms() {
    if (!analisador) return 0;
    var t = new Float32Array(analisador.fftSize);
    analisador.getFloatTimeDomainData(t);
    var s = 0;
    for (var i = 0; i < t.length; i++) s += t[i] * t[i];
    return +Math.sqrt(s / t.length).toFixed(4);
  }

  function volume(v) {
    if (v === undefined) return vol;
    vol = Math.max(0, Math.min(1, +v));
    if (mestre) mestre.gain.setTargetAtTime(vol, ctx.currentTime, 0.02);
    try { localStorage.setItem('som.volume', String(vol)); } catch (e) {}
    return vol;
  }

  function estado() {
    var carregadas = Object.keys(buf).length;
    return {
      modo: 'amostras', pronto: pronto, carregando: !pronto && !falha,
      faixas: carregadas, de: ESCADA.length, falha: falha,
      rodando: rodando, ctx: (ctx && ctx.state) || 'none',
      rpm: Math.round(rpmAtual), pedal: +pedalAtual.toFixed(2),
      trocas: stats.trocas, ticks: stats.ticks,
      peso_kb: 1548, boot_ms: 0
    };
  }

  window.SomA = {
    carrega: carrega, ligaAudio: ligaAudio, tick: tick, estado: estado, rms: rms,
    volume: volume,
    get pronto() { return pronto; },
    get falha() { return falha; },
    get contexto() { return ctx; },
    // entra no lugar de Som.* no moto-v4: mesma assinatura que o som sintetizado
    get info() { return estado(); },
    get stats() { return stats; },
    get master() { return { cadeia: 'amostras', trim: mestre ? mestre.gain.value : null, limiter: false }; },
    saida: function () { return mestre; },
    mede: function (ms) { return new Promise(function (res) { res({ modo: 'amostras', rms: rms() }); }); }
  };
})();
