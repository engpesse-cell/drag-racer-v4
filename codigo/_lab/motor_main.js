// motor_main.js — fachada do motor para a página: o engine_sim roda no WORKER e o PCM chega
// aqui e vai para o AudioWorklet. (Mesma API que a página já usa: boot/ligaAudio/tick/estado/sonda…)
//
// Histórico medido (15/11): a receita antiga de boot — es_set_brake(420) + es_dyno_soft(0.87) +
// es_starter — travava o motor em ~1.040 rpm com torque cravado em 309,8 Nm (sem combustão),
// tivesse no Worker ou na thread principal. Com o boot limpo ele queima nos dois lugares:
// escolhemos o Worker para não roubar a thread da página (0,6 s de CPU por segundo de áudio).
window.MotorLab = (() => {
  let w = null, pronto = false, carregando = false, falhou = '';
  let ctx = null, node = null, running = false;
  let carroAtual = 'corvette', ncil = 8, limite = 7000;
  let lead = 0, tAnt = 0, rpmAnt = 0;
  let info = {};                       // último bloco: rpm, torque, angulo, ms, bloqueado…
  let queued = 0, faltando = 0;
  const reg = [];

  function cria() {
    if (w) return w;
    w = new Worker('/_lab/motor_worker.js?v=' + Date.now());
    w.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'block') {
        info = d.info || {};
        faltando = Math.max(0, faltando - 1);
        if (node && running) {
          node.port.postMessage({ type: 'push', pcm: d.pcm, info: d.info }, [d.pcm.buffer]);
        }
      } else if (d.type === 'probe') {
        reg.push(d.dados);
        if (reg.length > 6) reg.shift();
        if (pendProbe) { const f = pendProbe; pendProbe = null; f(d.dados); }
      } else if (d.type === 'log') {
        if (pendLog) { const f = pendLog; pendLog = null; f(d.dados); }
      } else if (d.type === 'erro') {
        falhou = d.erro || 'erro no worker';
      }
    };
    w.onerror = (e) => { falhou = (e && e.message) || 'worker nao subiu'; };
    return w;
  }
  let pendProbe = null, pendLog = null;

  // TROCA DE CARRO: o motor carregado e' o .mr do carro. Trocar de carro na pagina sem
  // recarregar deixava a Ferrari com o LS7 dentro (medido: carro='corvette' depois de escolher
  // ferrari, corte 7000 em vez de 9000). Aqui o worker e' refeito com o .mr do carro novo.
  async function troca(carro) {
    const alvo = carro === 'ferrari' ? 'ferrari' : 'corvette';
    if (alvo === carroAtual && pronto) return true;
    pronto = false; queued = 0; info = {}; reg.length = 0; carroAtual = alvo;
    if (w) { try { w.terminate(); } catch (e) {} w = null; }
    const ok = await boot(alvo);
    if (ok && running && w) w.postMessage({ cmd: 'start' });
    return ok;
  }

  async function boot(nome) {
    if (pronto) return true;
    if (carregando) return false;
    carregando = true;
    carroAtual = nome === 'ferrari' ? 'ferrari' : 'corvette';
    try {
      cria();
      const r = await new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error('timeout carregando o motor')), 45000);
        const h = (e) => {
          const d = e.data || {};
          if (d.type === 'ready') { clearTimeout(t); w.removeEventListener('message', h); res(d.info); }
          if (d.type === 'erro') { clearTimeout(t); w.removeEventListener('message', h); rej(new Error(d.erro)); }
        };
        w.addEventListener('message', h);
        w.postMessage({ cmd: 'boot', carro: carroAtual });
      });
      ncil = r.ncil || 8; limite = r.lim || 7000; info.nome = r.nome;
      pronto = true; carregando = false;
      return true;
    } catch (e) {
      falhou = (e && e.message) || String(e);
      carregando = false;
      return false;
    }
  }

  async function ligaAudio(destino, contexto) {
    if (!pronto) return false;
    if (!node) {
      ctx = contexto || (window.__ctxAudio || new (window.AudioContext || window.webkitAudioContext)());
      await ctx.audioWorklet.addModule('/worklet.js?v=' + Date.now());
      node = new AudioWorkletNode(ctx, 'dyno-player');
      const trim = ctx.createGain(); trim.gain.value = 0.42;
      node.connect(trim); trim.connect(destino || ctx.destination);
      node.port.postMessage({ type: 'mode', mode: 'fone' });
      // o worklet informa quantos blocos ele ainda tem na fila: e' esse numero que regula o worker
      node.port.onmessage = (ev) => {
        const d = ev.data || {};
        if (d.type === 'stats') {
          queued = d.queued || 0;
          if (w && running) w.postMessage({ cmd: 'q', n: Math.max(0, 10 - queued) });
        }
      };
    }
    await ctx.resume();
    running = true;
    cria().postMessage({ cmd: 'start' });
    return true;
  }

  function tick(st) {
    if (!pronto || !st || !w) return;
    // ADIANTAMENTO DO ALVO: o dinamometro segue o giro com atraso (~150 rpm em aceleração).
    // Mando o alvo um pouco à frente, na velocidade com que o giro está subindo.
    const agora = performance.now();
    if (tAnt) {
      const dtl = Math.max(0.008, (agora - tAnt) / 1000);
      const dr = (st.rpm || 0) - rpmAnt;
      lead = Math.max(0, Math.min(260, (dr / dtl) * 0.075));
    }
    tAnt = agora; rpmAnt = st.rpm || 0;
    const ped = Math.max(0, Math.min(1, st.pedal || 0));
    const red = Math.round(st.limite || limite);
    w.postMessage({ cmd: 'tick', rpm: Math.round(st.rpm || 0), ped: ped, lead: Math.round(lead),
                    limite: red, quebrado: !!st.quebrado });
  }

  return {
    boot, ligaAudio, tick, troca,
    get pronto() { return pronto; },
    get falhou() { return falhou; },
    estado: () => ({
      pronto: pronto, carregando: carregando, falhou: falhou,
      ctx: (ctx && ctx.state) || (running ? 'running' : 'none'),
      ncil: ncil, carro: carroAtual, blocos: info.blocos || 0, msBlock: +(info.ms || 0).toFixed(2),
      queued: queued, cortando: info.cortando || 0, nCortes: info.nCortes || 0,
      rpmSim: Math.round(info.rpm || 0), torqueNm: info.torque || 0, angulo: info.angulo || 0,
      limite: limite, nome: info.nome || ''
    }),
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
      return new Promise((res) => {
        pendLog = res;
        w.postMessage({ cmd: 'log' });
        setTimeout(() => { if (pendLog === res) { pendLog = null; res(reg.slice(-6)); } }, 700);
      });
    },
    ign(on) { if (w) w.postMessage({ cmd: 'call', fn: 'es_ignition', args: [on ? 1 : 0] }); return !!on; },
    setFreq(hz) { if (w) w.postMessage({ cmd: 'call', fn: 'es_set_sim_freq', args: [hz] }); return hz; },
    get ncilindros() { return ncil; }
  };
})();
