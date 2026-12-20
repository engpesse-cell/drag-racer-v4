// =====================================================================================
// SOM POR BANCO PRÉ-RENDERIZADO (engine_sim calculado offline, em puxada de dinamômetro)
// Por que existe: em tempo real o engine_sim gasta 21,88 ms para cada 11,61 ms de áudio no
// aparelho do dono (1,88x o orçamento, 1.423 fomes) e o som picota. Aqui o MESMO engine_sim é
// calculado antes e o jogo só toca: custo de CPU ~0.
// Nada é sintetizado por nós: cada célula é saída crua do engine_sim, com o motor QUEIMANDO
// (afr ~13 e ar positivo medidos) — sem a puxada real o motor ficava só sendo arrastado e o
// som não tinha harmônico (era a causa do "som de brinquedo").
// Índice em COLUNAS de carga; dentro de cada coluna as células estão ordenadas por GIRO MEDIDO.
// =====================================================================================
(function (global) {
  'use strict';

  var B = {
    pronto: false, erro: '', ligado: false,
    taxa: 44100, seg: 0, colunas: [],
    pcm: null, cache: {}, nos: [],
    ctx: null, mestre: null,
    rpmAtual: -1, thrAtual: -1, ganhoAtual: 1, mudo: false,
    msCarga: 0, bytes: 0, cellas: 0
  };

  function bufferDe(col, k) {
    var chave = col + '_' + k, b = B.cache[chave];
    if (b) return b;
    var c = B.colunas[col].cellas[k];
    if (!c) return null;
    var buf = B.ctx.createBuffer(1, c.n, B.taxa), d = buf.getChannelData(0), off = c.off;
    for (var i = 0; i < c.n; i++) d[i] = B.pcm[off + i] / 32768;
    B.cache[chave] = buf;
    // cache com teto: descarta colunas longe da carga atual
    var ks = Object.keys(B.cache);
    if (ks.length > 16) {
      for (var j = 0; j < ks.length - 12; j++) {
        var cj = parseInt(ks[j].split('_')[0], 10);
        if (Math.abs(cj - col) > 1) delete B.cache[ks[j]];
      }
    }
    return buf;
  }

  // duas células vizinhas de giro dentro de uma coluna, com pesos que somam 1
  function vizinhos(col, rpm) {
    var L = B.colunas[col].cellas, i;
    if (!L.length) return [];
    if (rpm <= L[0].rpm) return [{ k: 0, w: 1, rpm: L[0].rpm }];
    if (rpm >= L[L.length - 1].rpm) return [{ k: L.length - 1, w: 1, rpm: L[L.length - 1].rpm }];
    for (i = 0; i < L.length - 1; i++) if (rpm >= L[i].rpm && rpm <= L[i + 1].rpm) break;
    var a = L[i], b2 = L[i + 1], fa = (rpm - a.rpm) / Math.max(1, b2.rpm - a.rpm);
    return [{ k: i, w: 1 - fa, rpm: a.rpm }, { k: i + 1, w: fa, rpm: b2.rpm }];
  }

  function colunasDe(thr) {
    var C = B.colunas, i, n = C.length;
    if (thr <= C[0].thr) return [{ c: 0, w: 1 }];
    if (thr >= C[n - 1].thr) return [{ c: n - 1, w: 1 }];
    for (i = 0; i < n - 1; i++) if (thr >= C[i].thr && thr <= C[i + 1].thr) break;
    var f = (thr - C[i].thr) / Math.max(1e-6, C[i + 1].thr - C[i].thr);
    return [{ c: i, w: 1 - f }, { c: i + 1, w: f }];
  }

  function criaVozes() {
    while (B.nos.length < 4) {
      var g = B.ctx.createGain(); g.gain.value = 0; g.connect(B.mestre);
      var s = B.ctx.createBufferSource(); s.loop = true; s.connect(g);
      B.nos.push({ src: s, ganho: g, col: -1, k: -1 });
    }
  }

  function tick(rpm, thr) {
    if (!B.pronto || !B.ligado) return;
    rpm = Math.max(400, Math.min(16000, rpm || 0));
    thr = Math.max(0, Math.min(1, thr === undefined ? 0 : thr));
    if (Math.abs(rpm - B.rpmAtual) < 8 && Math.abs(thr - B.thrAtual) < 0.01) return;
    B.rpmAtual = rpm; B.thrAtual = thr;
    var t = B.ctx.currentTime, cols = colunasDe(thr), vozes = [];
    for (var i = 0; i < cols.length; i++) {
      var vz = vizinhos(cols[i].c, rpm);
      for (var j = 0; j < vz.length; j++) vozes.push({ col: cols[i].c, k: vz[j].k, rpm: vz[j].rpm, w: vz[j].w * cols[i].w });
    }
    criaVozes();
    for (var n = 0; n < 4; n++) {
      var v = B.nos[n], alvo = vozes[n];
      if (!alvo || alvo.w < 0.002) { v.ganho.gain.setTargetAtTime(0, t, 0.03); continue; }
      var buf = bufferDe(alvo.col, alvo.k);
      if (!buf) { v.ganho.gain.setTargetAtTime(0, t, 0.03); continue; }
      if (v.col !== alvo.col || v.k !== alvo.k) {
        try { v.src.stop(); } catch (e) {}
        v.src = B.ctx.createBufferSource();
        v.src.buffer = buf; v.src.loop = true; v.src.connect(v.ganho);
        // entra em fase aleatória para não somar dois loops idênticos em antifase
        v.src.start(t, Math.random() * Math.max(0.001, (buf.duration || 1) * 0.9));
        v.col = alvo.col; v.k = alvo.k;
      }
      // correção de afinação: toca a célula no giro pedido (playbackRate clássico de banco)
      v.src.playbackRate.setTargetAtTime(Math.max(0.25, Math.min(4, rpm / alvo.rpm)), t, 0.02);
      v.ganho.gain.setTargetAtTime(alvo.w * B.ganhoAtual * (B.mudo ? 0 : 1), t, 0.02);
    }
  }

  async function carrega(base) {
    base = base || '/_lab-inercia/banco/';
    var t0 = performance.now();
    B.erro = '';
    try {
      var rj = await fetch(base + 'banco.json?v=' + Date.now());
      if (!rj.ok) throw new Error('banco.json http ' + rj.status);
      var j = await rj.json();
      B.taxa = j.taxa; B.seg = j.seg; B.colunas = j.colunas;
      B.cellas = j.colunas.reduce(function (a, c) { return a + c.cellas.length; }, 0);
      var rb = await fetch(base + 'banco.pcm?v=' + Date.now());
      if (!rb.ok) throw new Error('banco.pcm http ' + rb.status);
      var ab = await rb.arrayBuffer();
      B.pcm = new Int16Array(ab);
      B.bytes = ab.byteLength;
      B.pronto = true;
      B.msCarga = Math.round(performance.now() - t0);
      return { ok: true, bytes: B.bytes, ms: B.msCarga, cellas: B.cellas, colunas: B.colunas.length };
    } catch (e) { B.erro = String(e && e.message || e); throw e; }
  }

  function liga(ctx, destino) {
    B.ctx = ctx || B.ctx;
    if (!B.ctx) throw new Error('sem AudioContext');
    if (!B.mestre) {
      B.mestre = B.ctx.createGain();
      B.mestre.gain.value = 1;
      B.mestre.connect(destino || B.ctx.destination);
    }
    B.ligado = true;
    criaVozes();
    return true;
  }

  function desliga() {
    B.ligado = false;
    B.nos.forEach(function (v) { try { v.src.stop(); } catch (e) {} v.col = -1; v.k = -1; });
    if (B.mestre) { try { B.mestre.disconnect(); } catch (e) {} B.mestre = null; }
    B.nos = [];
  }

  function estado() {
    return { pronto: B.pronto, ligado: B.ligado, erro: B.erro, bytes: B.bytes, msCarga: B.msCarga,
             cellas: B.cellas, colunas: B.colunas.length, rpm: Math.round(B.rpmAtual),
             thr: +Math.max(0, B.thrAtual).toFixed(2), vozes: B.nos.filter(function (v) { return v.col >= 0; }).length,
             cache: Object.keys(B.cache).length, ganho: B.ganhoAtual, taxa: B.taxa,
             modo: 'banco engine_sim (puxada pré-renderizada)' };
  }

  global.BancoLab = {
    carrega: carrega, liga: liga, desliga: desliga, tick: tick, estado: estado,
    ganho: function (g) { B.ganhoAtual = Math.max(0, Math.min(4, g)); return B.ganhoAtual; },
    mudo: function (m) { B.mudo = !!m; return B.mudo; }, _b: B
  };
})(window);
