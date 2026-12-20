// motor_main2.js — fachada do motor para a página (v2, 17/11/2026).
//
// Diferenças em relação ao motor_main.js (o original continua intocado):
//   1) usa o motor_worker2.js, que CONFERE o pacote engine_sim.data antes de subir;
//   2) o pedido de som fica NA FILA: clicar "ligar som" durante o boot não se perde mais
//      (defeito medido: módulo ainda subindo + clique = ligaAudio() retorna false e a página
//      nunca mais tenta — silêncio permanente mesmo com o motor pronto);
//   3) plano B: se o engine_sim não subir, o som vem de um sintetizador local, rotulado como
//      tal. É melhor um motor sintético honesto do que silêncio sem explicação;  ← REVOGADO
//   4) diag(): devolve o diagnóstico cru (bytes do pacote, FS, es_load, erro) para a tela e
//      para o log.
//
// API igual à anterior: boot(carro) / ligaAudio(destino, ctx) / tick({rpm,pedal,limite}) /
// estado() / sonda() / troca(carro).

window.MotorLab = (() => {
  let w = null, pronto = false, carregando = false, falhou = '', ligando = null;
  let ctx = null, node = null, running = false;
  // CADEIA DE ÁUDIO PORTADA DO /_lab/ (o som que o dono aprovou). Lá é:
  //   PCM do motor -> EQ 8 bandas -> perfil do aparelho (HPF/dip/LPF) -> mestra -> compressor
  //   -> limitador -> teto (waveshaper) -> falante.
  // Aqui só tínhamos node -> gain 0.42 -> falante, e era por isso que soava pior.
  let cadeia = null;
  let carroAtual = 'ferrari', ncil = 8, limite = 9000, freqMotor = 44100, simFreq = 4500, blocoMotor = 1024;
  // último ajuste de som/espacial: precisa ser reaplicado quando o nó de áudio nasce
  let tuneAtual = null, espAtual = null, alvoAtual = null;
  // perfis de aparelho do /_lab/ (mesmos números): alto = HPF, baixo = LPF, dip em 3 kHz
  // O CORTE DE GRAVE DO MOTOR NÃO PODE SER O MESMO DE UMA AMOSTRA MUSICAL.
  // Medido: a 900 rpm as ordens dominantes caem em 60 Hz (ordem 4) e 120 Hz (ordem 8). O perfil
  // 'notebook' do /_lab/ corta em 110 Hz — isso APAGA o fundamental da marcha lenta e das rotações
  // baixas: o motor "desaparece" abaixo de ~3.000 rpm (lá a ordem 4 já está em 200 Hz e passa).
  // Por isso o barramento do MOTOR tem corte próprio, baixo (motorAlto), e a proteção do falante
  // fica com o limitador + um shelf no sub, que tiram energia sem arrancar o fundamental.
  const PERFIS = {
    notebook: { alto: 110, baixo: 4500,  dip: -4.0, motorAlto: 55,  motorShelf: -3 },
    fone:     { alto: 45,  baixo: 9000,  dip: -1.0, motorAlto: 35,  motorShelf: 0 },
    celular:  { alto: 300, baixo: 4000,  dip: -2.0, motorAlto: 80,  motorShelf: -4 },
    estudio:  { alto: 20,  baixo: 20000, dip: 0.0,  motorAlto: 20,  motorShelf: 0 }
  };
  let perfilAtual = 'notebook';
  function aplicaPerfil(nome) {
    const pr = PERFIS[nome] || PERFIS.notebook;
    perfilAtual = PERFIS[nome] ? nome : 'notebook';
    if (!ctx || !cadeia) return perfilAtual;
    const t = ctx.currentTime;
    const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;   // nunca NaN em AudioParam
    // o motor usa o corte DELE (motorAlto), não o corte de música
    cadeia.hpf.frequency.setTargetAtTime(num(pr.motorAlto, num(pr.alto, 55)), t, 0.05);
    cadeia.lpf.frequency.setTargetAtTime(num(pr.baixo, 4500), t, 0.05);
    cadeia.dip.gain.setTargetAtTime(num(pr.dip, 0), t, 0.05);
    if (cadeia.shelfSub) cadeia.shelfSub.gain.setTargetAtTime(num(pr.motorShelf, 0), t, 0.05);
    return perfilAtual;
  }
  let lead = 0, tAnt = 0, rpmAnt = 0;
  let durBloco = 0, emendas = 0, underruns = 0, ultStats = null, dinamicabaixou = 0;
  // DINÂMICA REAL (a que o wasm aceitou) e o orçamento de CPU medido no boot. O campo
  // 'dinamicabaixou' antigo vinha de uma escada que pedia 1200 Hz — valor que o binário IGNORA
  // (o piso é 2000). O painel anunciava um número que o motor nunca recebeu.
  let dinamicaHz = 4500, dinamicaCalibrada = 0, orcamentoPct = null, custoMs = 0;
  let info = {}, queued = 0, diag = {}, somPedido = false, tentativas = 0, modoAudio = 'cru';
  let progresso = { fase: '', pct: 0 }, onProgresso = null;
  const reg = [];

  function cria() {
    if (w) return w;
    w = new Worker('/_lab-inercia/motor_worker2.js?v=' + Date.now());
    w.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'progress') {
        progresso = { fase: d.fase, pct: d.pct };
        if (onProgresso) onProgresso(progresso);
      } else if (d.type === 'blocks') {
        const lista = d.lista || [];
        if (lista.length) info = lista[lista.length - 1].info || info;
        if (node && running) {
          for (const it of lista) node.port.postMessage({ type: 'push', pcm: it.pcm, info: it.info }, [it.pcm.buffer]);
        }
      } else if (d.type === 'probe') { reg.push(d.dados); if (reg.length > 6) reg.shift(); if (pendProbe) { const f = pendProbe; pendProbe = null; f(d.dados); } }
      else if (d.type === 'log') { if (d.dados && d.dados.dinamicaHz) {
          dinamicaHz = d.dados.dinamicaHz; dinamicabaixou = d.dados.dinamicaHz;
          if (d.dados.orcamentoPct != null) orcamentoPct = d.dados.orcamentoPct; }
        if (pendLog) { const f = pendLog; pendLog = null; f(d.dados); } }
      else if (d.type === 'bench') { if (pendBench) { const f = pendBench; pendBench = null; f(d.dados); } }
      else if (d.type === 'blocoOk') { blocoMotor = (d.dados && d.dados.bloco) || blocoMotor; durBloco = (d.dados && d.dados.ms) || durBloco;
        if (d.dados && d.dados.dinamicaHz) dinamicaHz = d.dados.dinamicaHz;
        if (d.dados && d.dados.orcamentoPct != null) orcamentoPct = d.dados.orcamentoPct;
        if (d.dados && d.dados.custoMs != null) custoMs = d.dados.custoMs;
        if (node) node.port.postMessage({ type: 'src', rate: freqMotor, bloco: blocoMotor });
        if (pendBloco) { const f = pendBloco; pendBloco = null; f(d.dados); } }
      else if (d.type === 'alvoOk') { if (pendAlvo) { const f = pendAlvo; pendAlvo = null; f(d.dados); } }
      else if (d.type === 'servoOk') { if (pendServo) { const f = pendServo; pendServo = null; f(d.dados); } }
      else if (d.type === 'naturalOk') { if (pendNatural) { const f = pendNatural; pendNatural = null; f(d.dados); } }
      else if (d.type === 'partidaOk') { if (pendPartida) { const f = pendPartida; pendPartida = null; f(d.dados); } }
      else if (d.type === 'clutchOk') { if (pendClutch) { const f = pendClutch; pendClutch = null; f(d.dados); } }
      else if (d.type === 'ambienteOk') { if (pendAmb) { const f = pendAmb; pendAmb = null; f(d.dados); } }
      else if (d.type === 'diag') { diag = d.dados || diag; }
      else if (d.type === 'erro') { falhou = d.erro || 'erro no worker'; diag = d.diag || diag; }
    };
    w.onerror = (e) => { falhou = 'worker: ' + ((e && e.message) || 'nao subiu'); };
    return w;
  }
  let pendProbe = null, pendLog = null, pendBench = null, pendBloco = null, pendAlvo = null, pendServo = null;
  let pendNatural = null, pendClutch = null, pendAmb = null, pendPartida = null;

  async function boot(nome) {
    if (pronto) return true;
    if (carregando) return false;
    carregando = true;
    carroAtual = ['corvette','ferrari_sport','ferrari_esp','ferrari_race','ferrari_seco'].indexOf(nome) >= 0 ? nome : 'ferrari';
    limite = carroAtual === 'corvette' ? 7000 : 9000;
    // 3 tentativas: cada uma recria o Worker e força um download NOVO do engine_sim.data
    // (pacote truncado em cache era a causa de "es_load: compile failed" no aparelho do dono)
    for (let tent = 0; tent < 3; tent++) {
      try {
        if (w) { try { w.terminate(); } catch (e) {} w = null; }
        cria();
        const r = await new Promise((res, rej) => {
          const t = setTimeout(() => rej(new Error('timeout de 60 s carregando o motor')), 60000);
          const h = (e) => {
            const d = e.data || {};
            if (d.type === 'ready') { clearTimeout(t); w.removeEventListener('message', h); res(d.info); }
            if (d.type === 'erro') { clearTimeout(t); w.removeEventListener('message', h); rej(new Error(d.erro)); }
          };
          w.addEventListener('message', h);
          w.postMessage({ cmd: 'boot', carro: carroAtual, tent: tent });
        });
        ncil = r.ncil || 8; limite = r.lim || limite; info.nome = r.nome; diag = r.diag || {};
        freqMotor = r.freq || 44100; blocoMotor = r.bloco || 1024; simFreq = r.simFreq || 4500;
        dinamicaHz = r.dinamicaHz || simFreq; dinamicaCalibrada = r.dinamicaCalibrada || dinamicaHz;
        orcamentoPct = r.orcamentoPct != null ? r.orcamentoPct : null;
        diag.calibracao = r.calibracao || diag.calibracao || null;
        diag.tentativaOk = tent + 1;
        pronto = true; carregando = false; falhou = '';
        tentativas = tent + 1;
        if (somPedido && !running) ligaAudio();      // pedido feito durante o boot vale agora
        return true;
      } catch (e) {
        falhou = (e && e.message) || String(e);
        tentativas = tent + 1;
        if (tent < 2) await new Promise((r2) => setTimeout(r2, 500 * (tent + 1)));
      }
    }
    carregando = false;
    // REGRA DO DONO: sem plano B. Se o engine_sim não sobe, o som NÃO toca e o motivo fica na
    // tela (diag().falhou) — silêncio honesto, nunca som falso.
    return false;
  }

  // ------------------------------------------------------------------ áudio do engine_sim
  async function ligaAudio(destino, contexto) {
    somPedido = true;
    if (!pronto) return false;            // ainda subindo: o boot termina e chama de novo
    // SINGLE-FLIGHT: o boot chama ligaAudio() e o gesto do dono chama de novo. Duas correntes
    // simultaneas faziam addModule() 2x e a 2a construia o node antes do registro do processor.
    if (!node && ligando) return ligando;
    if (!node && !ligando) ligando = _liga(destino, contexto).finally(() => { ligando = null; });
    if (!node) { try { await ligando; } catch (e) {} }
    if (!node) return false;
    await ctx.resume();
    running = true;
    falhou = '';                          // som de verdade tocando: a falha antiga nao vale mais
    cria().postMessage({ cmd: 'start' });
    return true;
  }

  async function _liga(destino, contexto) {
    if (!node) {
      ctx = contexto || window.__ctxAudio || new (window.AudioContext || window.webkitAudioContext)();
      try {
        await ctx.audioWorklet.addModule('/_lab-inercia/worklet-lab.js?v=' + Date.now());
        node = new AudioWorkletNode(ctx, 'dyno-player');
        // ---- cadeia completa (mesma do /_lab/, números iguais aos de lá) ----
        const trim = ctx.createGain(); trim.gain.value = 0.42;     // mesmo trim do /_lab/
        const eqIn = ctx.createGain();
        const BANDAS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
        const filtros = [];
        let no = eqIn;
        BANDAS.forEach((hz) => {
          const f = ctx.createBiquadFilter();
          f.type = 'peaking'; f.frequency.value = hz; f.Q.value = 1.1; f.gain.value = 0;
          no.connect(f); no = f; filtros.push(f);
        });
        // Q em lowpass/highpass é em dB (spec do Web Audio). 0,7 dB era levemente ressonante;
        // Butterworth = -3,01 dB.
        const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.Q.value = -3.01;
        const shelfSub = ctx.createBiquadFilter(); shelfSub.type = 'lowshelf'; shelfSub.frequency.value = 90; shelfSub.gain.value = 0;
        const dip = ctx.createBiquadFilter(); dip.type = 'peaking'; dip.frequency.value = 3000; dip.Q.value = 0.9; dip.gain.value = -4;
        const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.Q.value = -3.01;
        no.connect(shelfSub); shelfSub.connect(hpf); hpf.connect(dip); dip.connect(lpf);
        const mestra = ctx.createGain(); mestra.gain.value = 1;
        lpf.connect(mestra);
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -8; comp.knee.value = 8; comp.ratio.value = 3;
        comp.attack.value = 0.006; comp.release.value = 0.18;
        const lim = ctx.createDynamicsCompressor();
        lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20;
        lim.attack.value = 0.001; lim.release.value = 0.06;
        const teto = ctx.createWaveShaper();
        const curva = new Float32Array(4096);
        for (let i = 0; i < 4096; i++) {
          // O Web Audio mapeia a curva em [-1,+1]. Amostrar em [-1,4..1,4] dava ganho 1,4x
          // (+2,92 dB) na região que deveria ser LINEAR e movia o joelho de 0,7 para 0,5.
          const x = 2 * i / (4096 - 1) - 1, a = Math.abs(x), s = x < 0 ? -1 : 1;
          curva[i] = a <= 0.7 ? x : s * (0.7 + 0.28 * (1 - Math.exp(-(a - 0.7) / 0.28)));
        }
        teto.curve = curva; teto.oversample = '2x';
        mestra.connect(comp); comp.connect(lim); lim.connect(teto);
        // SEMPRE no falante. Antes era `destino || destination`: se alguém passasse um destino de
        // captura, o som ia só para a gravação e o jogador ficava sem ouvir (mudo silencioso).
        teto.connect(ctx.destination);
        if (destino && destino !== ctx.destination) teto.connect(destino);
        node.connect(trim); trim.connect(eqIn);
        cadeia = { eqIn: eqIn, filtros: filtros, bandas: BANDAS, hpf: hpf, dip: dip, lpf: lpf, shelfSub: shelfSub,
                   mestra: mestra, comp: comp, lim: lim, teto: teto, trim: trim };
        aplicaPerfil(perfilAtual);
        modoAudio = 'cru';
        node.port.postMessage({ type: 'mode', mode: modoAudio });
        node.port.postMessage({ type: 'src', rate: freqMotor, bloco: blocoMotor });
        if (tuneAtual) node.port.postMessage({ type: 'tune', params: tuneAtual });
        if (espAtual) node.port.postMessage({ type: 'espacial', params: espAtual });
        node.port.onmessage = (ev) => {
          const d = ev.data || {};
          if (d.type === 'stats') {
            ultStats = d; queued = d.queued || 0;
            durBloco = d.durBlocoMs || durBloco; emendas = d.emendas || 0; underruns = d.underruns || 0;
            // ANTES: mandava (10 - queued), que e DÉFICIT, e o worker tratava como profundidade
            // => o pump inundava a fila. Agora vai a profundidade REAL.
            // quando a aba está em segundo plano o navegador estrangula a página e os fomes
            // sobem sem culpa da máquina: nesse caso NÃO se adapta (nem buffer nem dinâmica).
            const vis = (typeof document === 'undefined' || document.visibilityState === 'visible');
            if (w && running) w.postMessage({ cmd: 'q', n: queued, u: underruns, vis: vis });
          }
        };
      } catch (e) {
        falhou = falhou || ('audioWorklet: ' + (e && e.message ? e.message : e));
        return false;
      }
    }
    return true;
  }

  function tick(st) {
    if (!st) return;
    if (!pronto || !w) return;
    const agora = performance.now();
    if (tAnt) {
      const dtl = Math.max(0.008, (agora - tAnt) / 1000);
      const dr = (st.rpm || 0) - rpmAnt;
      // ANTECIPAÇÃO (preditor): o som que o dono OUVE agora foi renderizado antes e ainda passa
      // pela saída do aparelho. Medido: o dyno do engine_sim segue um degrau 900->9000 rpm em
      // 23 ms (2 blocos) — ou seja, o motor NÃO tem inércia no som. O atraso é só o buffer.
      // Logo o horizonte certo é a latência medida (fila x bloco + latência de saída), não um
      // número fixo. Antes estava capado em 260 rpm: errado para um conta-giro a 14.800 rpm/s.
      const latSaidaMs = (ctx && ctx.outputLatency ? ctx.outputLatency * 1000 : 0);
      const horiz = Math.max(0.03, Math.min(0.15, ((queued * (durBloco || 11.6)) + latSaidaMs) / 1000));
      lead = Math.max(0, Math.min(2200, (dr / dtl) * horiz));
    }
    tAnt = agora; rpmAnt = st.rpm || 0;
    const ped = Math.max(0, Math.min(1, st.pedal || 0));
    w.postMessage({ cmd: 'tick', t: Date.now(), rpm: Math.round(st.rpm || 0), ped: ped, lead: Math.round(lead),
                    carga: Math.round(st.carga || 0),
                    limite: Math.round(st.limite || limite), quebrado: !!st.quebrado });
  }

  function setModoAudio(m) {
    modoAudio = /^(cru|fone|notebook|celular)$/.test(m) ? m : 'cru';
    if (node) node.port.postMessage({ type: 'mode', mode: modoAudio });
    return modoAudio;
  }

  // GRAVAÇÃO do que sai (prova de som sem depender do ouvido do dono): devolve base64 webm/opus
  function grava(ms) {
    return new Promise(function (res, rej) {
      try {
        if (!ctx || !node) return rej(new Error('sem audio'));
        var dest = ctx.createMediaStreamDestination();
        // grava o que SAI da cadeia (teto), igual ao __grava do /_lab/: é o som do falante
        var fonte = (cadeia && cadeia.teto) ? cadeia.teto : node;
        fonte.connect(dest);
        var rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus' });
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          try { (cadeia && cadeia.teto ? cadeia.teto : node).disconnect(dest); } catch (e) {}
          var fr = new FileReader();
          fr.onload = function () { res(String(fr.result).split(',')[1] || ''); };
          fr.readAsDataURL(new Blob(chunks, { type: 'audio/webm' }));
        };
        rec.start();
        setTimeout(function () { rec.stop(); }, ms);
      } catch (e) { rej(e); }
    });
  }

  // PCM CRU do worker (sem worklet, sem resample) — para medir a taxa real do engine_sim
  function pcmCru(n) {
    return new Promise(function (res, rej) {
      if (!w) return rej(new Error('sem worker'));
      var h = function (e) {
        var d = e.data || {};
        if (d.type === 'pcm') { w.removeEventListener('message', h); res({ dados: d.dados, alvo: d.alvo, rpm: d.rpm, freq: d.freq }); }
      };
      w.addEventListener('message', h);
      w.postMessage({ cmd: 'pcm', n: n || 6 });
      setTimeout(function () { w.removeEventListener('message', h); rej(new Error('timeout pcm')); }, 8000);
    });
  }

  return {
    boot, ligaAudio, tick, setModoAudio, grava, pcmCru,
    get progresso() { return progresso; },
    aoProgresso: function (fn) { onProgresso = fn; },
    get modoAudio() { return modoAudio; },
    get pronto() { return pronto; },
    get falhou() { return falhou; },
    get modo() { return pronto ? 'engine_sim' : '—'; },
    diag: () => ({ pronto: pronto, carregando: carregando, falhou: falhou, diag: diag,
                   modo: pronto ? 'engine_sim' : 'sem som', somPedido: somPedido,
                   tentativas: tentativas }),
    estado: () => ({
      pronto: pronto, carregando: carregando, falhou: falhou,
      ctx: (ctx && ctx.state) || (running ? 'running' : 'none'),
      ncil: ncil, carro: carroAtual, blocos: info.blocos || 0, msBlock: +(info.ms || 0).toFixed(2),
      queued: queued, cortando: info.cortando || 0, nCortes: info.nCortes || 0,
      freqMotor: freqMotor, blocoMotor: blocoMotor, durBlocoMs: durBloco, emendas: emendas, underruns: underruns,
      latenciaMs: Math.round(queued * (durBloco || (blocoMotor / freqMotor * 1000))), simFreq: dinamicaHz, stats: ultStats,
      dinamicaAutomatica: dinamicabaixou || null,
      dinamicaHz: dinamicaHz, dinamicaCalibrada: dinamicaCalibrada || null,
      orcamentoPct: orcamentoPct, custoMs: +(info.ms || custoMs || 0).toFixed(2),
      // LATÊNCIA DO DISPOSITIVO: Bluetooth/AirPlay somam centenas de ms a segundos e NÃO são
      // do nosso pipeline. Sem este número, qualquer 'som atrasado' vira palpite.
      baseLatenciaMs: +(ctx && ctx.baseLatency ? ctx.baseLatency * 1000 : 0).toFixed(1),
      saidaLatenciaMs: +(ctx && ctx.outputLatency ? ctx.outputLatency * 1000 : 0).toFixed(1),
      taxaSaida: (ctx && ctx.sampleRate) || null,
      rpmSim: Math.round(info.rpm || 0), torqueNm: info.torque || 0, angulo: info.angulo || 0,
      limite: limite, nome: info.nome || '',
      modo: pronto ? 'engine_sim' : 'sem som', diag: diag
    }),
    // ---------- SOM: tudo editável ao vivo (o dono pediu som 100% configurável) ----------
    setBloco(n) {
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendBloco = res; w.postMessage({ cmd: 'bloco', bloco: n }); });
    },
    setAlvo(n) {
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendAlvo = res; w.postMessage({ cmd: 'alvo', n: n }); });
    },
    perfil(nome) { return aplicaPerfil(nome); },
    perfilAtual() { return perfilAtual; },
    ganhoMestre(db) {
      if (cadeia && ctx) cadeia.mestra.gain.setTargetAtTime(Math.pow(10, (db || 0) / 20), ctx.currentTime, 0.05);
      return db;
    },
    eqBanda(i, db) {
      if (cadeia && cadeia.filtros[i] && ctx) cadeia.filtros[i].gain.setTargetAtTime(db || 0, ctx.currentTime, 0.05);
    },
    sintonia(params) {                 // ganho, limiter, filtro, drive, presença, lift
      tuneAtual = params || {};
      if (node) node.port.postMessage({ type: 'tune', params: tuneAtual });
      return params;
    },
    // ================= DETECÇÃO DO APARELHO DO JOGADOR =================
    // O navegador NÃO entrega o modelo do celular (o UA do iPhone é congelado e o Android
    // esconde o modelo). Então a detecção honesta é: (a) classe do aparelho pela plataforma,
    // (b) o que REALMENTE define qualidade de som: taxa do contexto, latência do dispositivo,
    // canais, tamanho do quantum de render, AudioWorklet e vazão do nosso motor de áudio.
    // (c) TESTE DE ESTÉREO REAL: toca um tom só na esquerda e mede cada canal de volta. Se o
    //     aparelho devolver energia igual nos dois, ele está fazendo downmix mono — e aí spatial
    //     seria mentira. Esse teste é a diferença entre "tem estéreo" e "eu acho que tem".
    async sondaAparelho() {
      const n = navigator || {};
      const ua = n.userAgent || '';
      const plat = (n.userAgentData && n.userAgentData.platform) || n.platform || '';
      let classe = 'desktop';
      if (/iPhone|iPad|iPod/.test(ua) || (plat === 'iOS')) classe = /iPad/.test(ua) ? 'tablet-apple' : 'celular-apple';
      else if (/Android/.test(ua)) classe = /Mobile/.test(ua) ? 'celular-android' : 'tablet-android';
      else if (/Macintosh/.test(ua) || plat === 'macOS') classe = 'desktop-apple';

      const c = ctx || window.__ctxAudio || null;
      const rep = {
        classe: classe, plataforma: plat || '—',
        nucleos: n.hardwareConcurrency || null,
        memoriaGB: n.deviceMemory || null,
        toque: ('maxTouchPoints' in n) ? n.maxTouchPoints : null,
        tela: (screen ? screen.width + 'x' + screen.height : '—') + ' @' + (window.devicePixelRatio || 1) + 'x',
        worklet: !!(c || window.AudioContext) && !!(window.AudioWorkletNode),
        audio: null, estereo: null
      };
      if (!c) { return rep; }
      rep.audio = {
        taxa: c.sampleRate,
        baseLatenciaMs: +((c.baseLatency || 0) * 1000).toFixed(2),
        saidaLatenciaMs: +((c.outputLatency || 0) * 1000).toFixed(2),
        quantum: c.renderQuantumSize || null,
        canais: (c.destination && c.destination.maxChannelCount) || 0,
        estado: c.state
      };
      // iOS devolve maxChannelCount = 0 (limitação conhecida do WebKit) -> testa na prática
      try {
        const osc = c.createOscillator(), g = c.createGain();
        const merge = c.createChannelMerger(2), split = c.createChannelSplitter(2);
        const anL = c.createAnalyser(), anR = c.createAnalyser();
        anL.fftSize = anR.fftSize = 2048;
        g.gain.value = 0.25; osc.frequency.value = 440;
        osc.connect(g); g.connect(merge, 0, 0);          // tom SÓ no canal esquerdo
        merge.connect(c.destination); merge.connect(split);
        split.connect(anL, 0); split.connect(anR, 1);
        await c.resume();
        osc.start();
        await new Promise((r) => setTimeout(r, 350));
        const buf = new Float32Array(2048);
        anL.getFloatTimeDomainData(buf);
        let sL = 0; for (let i = 0; i < buf.length; i++) sL += buf[i] * buf[i];
        anR.getFloatTimeDomainData(buf);
        let sR = 0; for (let i = 0; i < buf.length; i++) sR += buf[i] * buf[i];
        osc.stop(); try { osc.disconnect(); g.disconnect(); merge.disconnect(); split.disconnect(); } catch (e) {}
        const rmsL = Math.sqrt(sL / 2048), rmsR = Math.sqrt(sR / 2048);
        rep.estereo = {
          rmsEsq: +rmsL.toFixed(5), rmsDir: +rmsR.toFixed(5),
          separacaoDb: +(20 * Math.log10((rmsL + 1e-9) / (rmsR + 1e-9))).toFixed(1),
          real: rmsL > 0.01 && rmsR < rmsL * 0.25
        };
      } catch (e) { rep.estereo = { erro: String(e && e.message || e) }; }
      return rep;
    },
    espacial(on, azimute, distancia) {
      espAtual = { on: !!on, azimute: azimute || 0, distancia: distancia || 1 };
      if (node) node.port.postMessage({ type: 'espacial', params: espAtual });
    },
    maquina() {
      // FATOS DO COMPUTADOR DO JOGADOR (nada estimado: o que a API entrega)
      const n = navigator || {};
      const c = ctx || window.__ctxAudio || null;
      return {
        nucleos: n.hardwareConcurrency || null,
        memoriaGB: n.deviceMemory || null,
        plataforma: (n.userAgentData && n.userAgentData.platform) || n.platform || '',
        audio: c ? {
          taxa: c.sampleRate, baseLatenciaMs: +((c.baseLatency || 0) * 1000).toFixed(1),
          saidaLatenciaMs: +((c.outputLatency || 0) * 1000).toFixed(1),
          canais: (c.destination && c.destination.maxChannelCount) || null, estado: c.state
        } : null,
        motor: { taxaAudio: freqMotor, dinâmica: dinamicaHz, dinâmicaCalibrada: dinamicaCalibrada || null,
                 bloco: blocoMotor, msBloco: durBloco, msPorBlocoReal: +(info.ms || 0).toFixed(2),
                 orcamentoPct: orcamentoPct },
        desempenho: { blocos: info.blocos || 0, msPorBloco: +(info.ms || 0).toFixed(2), fomes: underruns, fila: queued }
      };
    },
    // AMBIENTE: 'rua' (padrão — motor no chão manda) | 'bancada' (dinamômetro segura o giro)
    ambiente(qual, opts) {
      if (!w) return Promise.resolve(null);
      const o = opts || {};
      return new Promise((res) => { pendAmb = res; w.postMessage({ cmd: 'modoAmbiente', qual: qual, rpm: o.rpm, carga: o.carga, soltar: !!o.soltar }); });
    },
    partida(opts) {
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendPartida = res; w.postMessage({ cmd: 'partidaSonda', carga: (opts||{}).carga, thr: (opts||{}).thr }); });
    },
    natural(opts) {                     // motor solto: throttle + carga, mede onde assenta
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendNatural = res; w.postMessage({ cmd: 'naturalSonda', thr: (opts || {}).thr, cargas: (opts || {}).cargas }); });
    },
    embreagem(opts) {                   // embreagem como variável
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendClutch = res; w.postMessage({ cmd: 'clutchSonda', thr: (opts || {}).thr, carga: (opts || {}).carga, vals: (opts || {}).vals }); });
    },
    servo(de, para) {
      if (!w) return Promise.resolve(null);
      return new Promise((res) => { pendServo = res; w.postMessage({ cmd: 'servoSonda', de: de, para: para }); });
    },
    banco(ms) {
      if (!pronto || !w) return Promise.resolve(null);
      return new Promise((res) => { pendBench = res; w.postMessage({ cmd: 'bench', ms: ms || 5000 }); });
    },
    sondaMotor() {
      if (!pronto || !w) return Promise.resolve(null);
      return new Promise((res) => {
        pendProbe = res;
        w.postMessage({ cmd: 'probe' });
        setTimeout(() => { if (pendProbe === res) { pendProbe = null; res(reg[reg.length - 1] || null); } }, 900);
      });
    },
    sonda() { return this.sondaMotor(); },
    qaCall(fn, args) { if (w) w.postMessage({ cmd: 'call', fn: fn, args: args || [] }); return true; },
    logCmd() {
      if (!w) return Promise.resolve(reg.slice(-6));
      return new Promise((res) => { pendLog = res; w.postMessage({ cmd: 'log' });
        setTimeout(() => { if (pendLog === res) { pendLog = null; res(reg.slice(-6)); } }, 700); });
    },
    ign(on) { if (w) w.postMessage({ cmd: 'call', fn: 'es_ignition', args: [on ? 1 : 0] }); return !!on; },
    setFreq(hz) { if (w) w.postMessage({ cmd: 'call', fn: 'es_set_sim_freq', args: [hz] }); return hz; },
    get ncilindros() { return ncil; }
  };
})();
