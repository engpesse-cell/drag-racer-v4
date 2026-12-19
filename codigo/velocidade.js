/* ===== velocidade.js — SENSACAO DE VELOCIDADE (dono, 23/11) ====================
   Pedido do dono: "ta faltando coisas que aumentem a sensacao de velocidade...
   motion blur e o que mais?"

   O que existia era `canvas.style.filter = blur(Npx)` no canvas INTEIRO: dois
   problemas medidos. (1) o blur nao tem direcao — embacia tudo, inclusive a moto
   que o dono quer ver; (2) `filter` no canvas WebGL obriga o Safari a passar o
   quadro por um compositing extra (custo alto no DPR 2 = 1720x898).

   Aqui o rastro anda: a cena vai para uma textura e um shader de 6 amostras
   puxa o quadro na direcao da FUGA (centro da tela). Zero rastro no centro
   (moto/perna do piloto ficam nitidos), rastro maximo na periferia.
   No mesmo passe entram vinheta e um fio de aberracao cromatica.

   Custo: 1 render-target + 1 passe fullscreen com 6 taps. Medido em VEL.stats().
   Desligado (forca < 0.02) o jogo desenha direto, sem custo nenhum.
   ============================================================================ */
window.VEL = (function () {
  // three.min.js e' carregado DEPOIS deste arquivo (ordem do jogo.html), entao
  // THREE nao pode ser lido aqui no load: resolve dentro de cada chamada.
  var ligado = true, forca = 0, kmh = 0;

  var alvo = null, wAlvo = 0, hAlvo = 0;
  // ORCAMENTO (regra do dono: nada de pesar o jogo). Se o passe passar de
  // 2,5 ms de media, a textura cai para 70% e o shader continua igual: o
  // rastro perde nitidez onde ja' e' borrao e o custo cai ~50%.
  var escala = 1.0, orcamento = 2.5, amostras = [], degradou = 0;
  var cenaQ = null, camQ = null, mat = null;
  var nPasses = 0, msPasses = 0, msUltimo = 0, msCena = 0, msBlur = 0;

  var VS = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  var FS = [
    'precision highp float;',
    'uniform sampler2D tDif;',
    'uniform float uF;',      // 0..1 — forca do rastro
    'uniform float uVig;',    // escurecimento da periferia
    'uniform float uAb;',     // aberracao cromatica (em uv)
    'uniform vec2  uCentro;', // a fuga: centro da tela
    'varying vec2 vUv;',
    'void main(){',
    '  vec2 d = vUv - uCentro;',
    '  float r = length(d);',
    // a moto fica no centro-baixo: raio pequeno -> nenhum rastro nela
    '  float m = smoothstep(0.07, 0.66, r);',
    '  float amt = uF * 0.095 * m;',
    '  vec3 c = vec3(0.0); float w = 0.0;',
    '  for (int i = 0; i < 6; i++){',
    '    float t = float(i) / 5.0;',
    '    float k = 1.0 - t * 0.55;',       // amostra perto do pixel pesa mais
    '    c += texture2D(tDif, vUv - d * amt * t).rgb * k;',
    '    w += k;',
    '  }',
    '  c /= w;',
    '  float ab = uAb * m;',
    '  if (ab > 0.0002){',
    '    c.r = texture2D(tDif, vUv - d * ab).r;',
    '    c.b = texture2D(tDif, vUv + d * ab).b;',
    '  }',
    '  float v = smoothstep(0.46, 1.06, r);',
    '  c *= 1.0 - v * uVig;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  function garante(renderer) {
    var T = window.THREE;
    if (!T) return false;
    var s = new T.Vector2();
    renderer.getDrawingBufferSize(s);
    var w = Math.max(2, Math.round(s.x * escala)), h = Math.max(2, Math.round(s.y * escala));
    if (alvo && w === wAlvo && h === hAlvo) return true;
    if (alvo) { alvo.dispose(); alvo = null; }
    alvo = new T.WebGLRenderTarget(w, h, {
      minFilter: T.LinearFilter, magFilter: T.LinearFilter,
      format: T.RGBAFormat, depthBuffer: true, stencilBuffer: false
    });
    wAlvo = w; hAlvo = h;
    if (!cenaQ) {
      cenaQ = new T.Scene();
      camQ = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      mat = new T.ShaderMaterial({
        uniforms: {
          tDif: { value: alvo.texture },
          uF: { value: 0 }, uVig: { value: 0 }, uAb: { value: 0 },
          uCentro: { value: new T.Vector2(0.5, 0.52) }
        },
        vertexShader: VS, fragmentShader: FS,
        depthTest: false, depthWrite: false
      });
      cenaQ.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
    } else {
      mat.uniforms.tDif.value = alvo.texture;
    }
    return true;
  }

  function desenha(renderer, scene, camera) {
    if (!ligado || forca < 0.02 || !window.THREE) {
      if (renderer.getRenderTarget && renderer.getRenderTarget()) renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    var t0 = (window.performance || Date).now();
    try {
      if (!garante(renderer)) { renderer.render(scene, camera); return; }
      renderer.setRenderTarget(alvo);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      var t1 = (window.performance || Date).now();
      mat.uniforms.uF.value = forca;
      mat.uniforms.uVig.value = 0.08 + 0.34 * forca;
      // aberracao cromatica DESLIGADA (medido 23/11): no mastro ela virou
      // franja verde/vermelha — o dono le isso como defeito, nao como velocidade.
      mat.uniforms.uAb.value = 0;
      renderer.render(cenaQ, camQ);
      var t2 = (window.performance || Date).now();
      nPasses++;
      msCena += (t1 - t0); msBlur += (t2 - t1);
      msPasses += (t2 - t0);
      // vigia de custo: 60 amostras, decide uma vez por nivel
      amostras.push(t2 - t1);
      if (amostras.length > 60) amostras.shift();
      if (amostras.length === 60 && escala > 0.55) {
        var soma = 0; for (var q = 0; q < 60; q++) soma += amostras[q];
        if (soma / 60 > orcamento) {
          escala = escala > 0.85 ? 0.70 : 0.55; degradou++;
          amostras.length = 0;
          if (alvo) { alvo.dispose(); alvo = null; }   // recria no proximo quadro
        }
      }
    } catch (e) {
      // NUNCA deixar a tela preta: volta a desenhar direto e desliga o passe
      ligado = false;
      window.__ERROVEL = String(e && e.message || e);
      try { renderer.setRenderTarget(null); renderer.render(scene, camera); } catch (e2) {}
      return;
    }
    msUltimo = (window.performance || Date).now() - t0;
  }

  // ---------------------------------------------------------------- VENTO
  // Ruido marrom em loop -> passa-baixa -> ganho. Nao e' sintese por quadro:
  // e' UM buffer de 2 s tocando, custo de CPU ~0. Sobe com o quadrado da
  // velocidade, que e' como o ouvido sente arrasto de ar.
  var vento = { no: null, filtro: null, ganho: null, fonte: null, lig: true };
  function somVento(ctx) {
    if (vento.no) return vento;
    var sr = ctx.sampleRate || 48000, n = Math.floor(sr * 2);
    var buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    var ult = 0;
    for (var i = 0; i < n; i++) {
      var branco = Math.random() * 2 - 1;
      ult = (ult + 0.02 * branco) / 1.02;      // integra -> marrom
      d[i] = ult * 3.2;
    }
    var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(ctx.destination);
    s.start(0);
    vento.no = buf; vento.filtro = f; vento.ganho = g; vento.fonte = s;
    return vento;
  }
  function ventoTick() {
    var ctx = window.__ctxAudio;
    if (!ctx || ctx.state === 'suspended') return;
    try { somVento(ctx); } catch (e) { window.__ERROVEL = 'vento: ' + (e && e.message); return; }
    var a = ctx.currentTime;
    var gAlvo = vento.lig ? (0.004 + 0.045 * forca * forca) : 0;
    var fAlvo = 260 + 1100 * forca;
    try {
      vento.ganho.gain.setTargetAtTime(gAlvo, a, 0.12);
      vento.filtro.frequency.setTargetAtTime(fAlvo, a, 0.12);
    } catch (e3) {}
  }

  return {
    desenha: desenha,
    set: function (f, kmhAgora) {
      forca = Math.max(0, Math.min(1, +f || 0));
      if (kmhAgora !== undefined) kmh = +kmhAgora || 0;
      ventoTick();
    },
    get: function () { return { forca: forca, kmh: kmh, ligado: ligado }; },
    vento: function (on) { vento.lig = !!on; if (!vento.lig && vento.ganho) try { vento.ganho.gain.value = 0; } catch (e) {} },
    liga: function (on) { ligado = !!on; },
    // aquece: compila o shader e aloca a textura FORA do acelerador do jogador
    aquece: function (renderer, scene, camera) {
      try {
        var antes = forca; forca = 1;
        if (garante(renderer)) {
          renderer.setRenderTarget(alvo); renderer.clear();
          if (scene && camera) renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          mat.uniforms.uF.value = 0.5;
          renderer.render(cenaQ, camQ);
        }
        forca = antes; nPasses = 0; msCena = 0; msBlur = 0; msPasses = 0; amostras.length = 0;
      } catch (eAW) { window.__ERROVEL = 'aquece: ' + (eAW && eAW.message); }
    },
    zera: function () { nPasses = 0; msPasses = 0; msCena = 0; msBlur = 0; },
    stats: function () {
      return {
        forca: +forca.toFixed(3),
        passes: nPasses,
        msMedio: nPasses ? +(msPasses / nPasses).toFixed(2) : 0,
        msCena: nPasses ? +(msCena / nPasses).toFixed(2) : 0,
        msBlur: nPasses ? +(msBlur / nPasses).toFixed(2) : 0,
        msUltimo: +msUltimo.toFixed(2),
        alvo: wAlvo + 'x' + hAlvo,
        escala: escala,
        degradou: degradou,
        vento: !!vento.ganho,
        erro: window.__ERROVEL || null
      };
    }
  };
})();
