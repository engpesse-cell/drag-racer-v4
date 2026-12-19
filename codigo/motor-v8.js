/* V8 EM V — duas arquiteturas reais, mesma geometria verdadeira:
   FERRARI F136 FB (458): 90° V8 · plano 180° (flat) · furo 94,0 · curso 81,0 · DOHC 32v · 9.000 rpm
   CORVETTE LS7 (C6 Z06): 90° V8 · plano 90° (cross) · furo 104,8 · curso 101,6 · OHV 16v · 7.000 rpm
   Fontes: Wikipedia F136 (94x81, flat-plane) · Summit/Motor.com LS7 (stroke 4.000", rod 6.067", deck 9.240",
   ordem 1-8-7-2-6-5-4-3). Biela do Ferrari: derivada por relação biela/curso 1,75 (não achei oficial).
   Medidas em metros. Eixos: X = eixo do virabrequim · Y = altura · Z = lateral (bancos a ±45°). */
(function () {
  var T = window.THREE;

  var ENGINES = {
    ferrari: {
      nome: 'Ferrari F136 FB', sub: '458 Italia · 4.5 V8', plano: 'flat', planoRot: 'plano 180° (flat-plane)',
      valv: 'DOHC 32v', rpm: 9000,
      BORE: 0.094, STROKE: 0.081, ROD: 0.14175, COMP: 0.030, PASS: 0.104,
      throws: [0, 180, 180, 0],                 // UDDU
      numR: [1, 2, 3, 4], numL: [5, 6, 7, 8],   // numeração Ferrari: 1-4 banco direito, 5-8 esquerdo
      ordem: null,                              // ordem não fechou com fonte: sai da geometria (rotativo)
      notaOrdem: 'sequência sai do próprio virabrequim (não publiquei ordem de fonte)'
    },
    corvette: {
      nome: 'Chevrolet LS7', sub: 'Corvette C6 Z06 · 7.0 V8', plano: 'cross', planoRot: 'plano 90° (cross-plane)',
      valv: 'OHV 16v', rpm: 7000,
      BORE: 0.1048, STROKE: 0.1016, ROD: 0.1541, COMP: 0.0298, PASS: 0.1118,
      throws: [0, 90, 270, 180],
      numR: [1, 3, 5, 7], numL: [2, 4, 6, 8],
      ordem: [1, 8, 7, 2, 6, 5, 4, 3],
      notaOrdem: 'ordem LS: 1-8-7-2-6-5-4-3 (confere 8/8 com o virabrequim)'
    }
  };

  function M(c, m, r, e) {
    return new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r,
      emissive: new T.Color(e === undefined ? 0x080c11 : e), emissiveIntensity: 0.30 });
  }
  var mCrank = M(0xb6c0ca, 0.95, 0.24), mRod = M(0xd3dbe3, 0.92, 0.28),
      mPist = M(0xdae1e8, 0.82, 0.31), mRing = M(0x14171a, 0.55, 0.70, 0x000000);
  var mGhost = new T.MeshStandardMaterial({ color: 0x7694ad, metalness: 0.25, roughness: 0.45,
      transparent: true, opacity: 0.075, depthWrite: false, side: T.DoubleSide,
      emissive: new T.Color(0x081420), emissiveIntensity: 0.5 });

  function cyl(rt, rb, h, mat, seg) { return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), mat); }
  function X(o) { o.rotation.z = Math.PI / 2; return o; }

  window.MOTORES_V8 = ENGINES;

  window.construirV8 = function (chave, opts) {
    opts = opts || {};
    var E = ENGINES[chave];
    var R = E.STROKE / 2, ROD = E.ROD, RP = E.BORE / 2 - 0.0035;
    var CY = 0.16;                                        // centro do virabrequim (referência interna)
    var DECK = CY + R + ROD + E.COMP;                     // coroa no PMS = deck (por construção)
    var P = E.PASS;
    var POSX = [-1.5 * P, -0.5 * P, 0.5 * P, 1.5 * P];     // 4 posições longitudinais
    var BETA = { R: Math.PI / 4, L: -Math.PI / 4 };        // V de 90°

    var G = new T.Group(); G.name = 'v8_' + chave;
    var desloc = 0.0;

    // ---------------------------------------------------------------- cilindros (posição, banco, pino)
    var cils = [];
    for (var p = 0; p < 4; p++) {
      cils.push({ n: E.numR[p], banco: 'R', x: POSX[p], thr: E.throws[p] });
      cils.push({ n: E.numL[p], banco: 'L', x: POSX[p], thr: E.throws[p] });
    }

    // ---------------------------------------------------------------- virabrequim
    var crank = new T.Group(); crank.name = 'virabrequim';
    crank.position.set(desloc, CY, 0);
    crank.add(X(cyl(0.032, 0.032, 4 * P + 0.24, mCrank, 28)));
    for (var t = 0; t < 4; t++) {
      var al = E.throws[t] * Math.PI / 180;
      var braco = new T.Mesh(new T.BoxGeometry(0.024, R + 0.045, 0.082), mCrank);
      braco.position.set(POSX[t], Math.cos(al) * (R / 2), Math.sin(al) * (R / 2));
      braco.rotation.x = al; crank.add(braco);
      var pino = X(cyl(0.026, 0.026, 2 * 0.030 + 0.014, mCrank, 22));
      pino.position.set(POSX[t], R * Math.cos(al), R * Math.sin(al));
      crank.add(pino);
      var peso = E.plano === 'flat' ? 0.040 : 0.058;      // flat-plane usa contrapeso pequeno
      var cw = X(cyl(peso, peso, 0.022, mCrank, 26));
      cw.position.set(POSX[t], -R * 0.86 * Math.cos(al), -R * 0.86 * Math.sin(al));
      crank.add(cw);
    }
    G.add(crank);

    // ---------------------------------------------------------------- bielas, pistões e camisas
    var pecas = [];
    cils.forEach(function (c, k) {
      var b = BETA[c.banco];
      // biela
      var biela = new T.Group(); biela.name = 'biela_' + c.n;
      biela.add(X(new T.Mesh(new T.TorusGeometry(0.033, 0.011, 10, 24), mRod)));
      biela.add(X(cyl(0.033, 0.033, 0.030, mRod, 20)));
      var haste = new T.Mesh(new T.BoxGeometry(0.016, ROD, 0.028), mRod);
      haste.position.y = ROD / 2; biela.add(haste);
      var nervA = new T.Mesh(new T.BoxGeometry(0.022, ROD * 0.88, 0.008), mRod);
      nervA.position.set(0, ROD / 2, 0.014); biela.add(nervA);
      var nervB = nervA.clone(); nervB.position.z = -0.014; biela.add(nervB);
      var pe = X(cyl(0.020, 0.020, 0.030, mRod, 18)); pe.position.y = ROD; biela.add(pe);
      G.add(biela);

      // pistão (origem no pino)
      var pistao = new T.Group(); pistao.name = 'pistao_' + c.n;
      pistao.add(cyl(RP, RP, 0.058, mPist, 30));
      var coroa = cyl(RP * 0.995, RP, 0.004, mPist, 30);
      coroa.position.y = E.COMP - 0.002; pistao.add(coroa);
      var bowl = cyl(RP * 0.6, RP * 0.6, 0.0035, mRing, 22);
      bowl.position.y = E.COMP - 0.0045; pistao.add(bowl);
      for (var an = 0; an < 3; an++) {
        var anel = new T.Mesh(new T.TorusGeometry(RP * 0.99, 0.0018, 6, 28), mRing);
        anel.rotation.x = Math.PI / 2; anel.position.y = E.COMP - 0.010 - an * 0.008;
        pistao.add(anel);
      }
      pistao.add(X(cyl(0.015, 0.015, 0.056, mCrank, 14)));
      G.add(pistao);

      // sem aro fantasma: na vista lateral ele flutuava solto e poluía a leitura do mecanismo

      var brilho = new T.Mesh(new T.SphereGeometry(0.023, 14, 10),
        new T.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0,
                                  blending: T.AdditiveBlending, depthWrite: false }));
      G.add(brilho);

      pecas.push({ c: c, beta: b, biela: biela, pistao: pistao, brilho: brilho });
      c.base = ((b - c.thr * Math.PI / 180) * 180 / Math.PI + 720) % 360;   // TDC em graus
    });

    // ---------------------------------------------------------------- quem dispara em cada TDC (90° de intervalo)
    var slot = {};                                           // graus(0..720) -> [cilindros]
    pecas.forEach(function (o) {
      [0, 1].forEach(function (k) {
        var a = Math.round((o.c.base + 360 * k) % 720);
        (slot[a] = slot[a] || []).push(o);
      });
    });
    var angs = Object.keys(slot).map(Number).sort(function (x, y) { return x - y; });
    var usados = {}, seq = [];
    angs.forEach(function (a) {
      var cands = slot[a].filter(function (o) { return !usados[o.c.n]; });
      if (!cands.length) { usados = {}; cands = slot[a].slice(); }
      if (E.ordem) {
        cands.sort(function (x, y) { return E.ordem.indexOf(x.c.n) - E.ordem.indexOf(y.c.n); });
      } else {
        cands.sort(function (x, y) { return x.c.n - y.c.n; });
      }
      var esc = cands[0]; usados[esc.c.n] = 1; esc.fogo = a;
      seq.push({ ang: a, cil: esc.c.n, banco: esc.c.banco });
    });

    // pulsos por banco (o que faz o som): intervalo entre disparos do mesmo lado
    var pulsos = { R: [], L: [] };
    seq.forEach(function (s) { pulsos[s.banco].push(s.ang); });
    var interv = {};
    ['R', 'L'].forEach(function (b) {
      var ps = pulsos[b].slice().sort(function (x, y) { return x - y; });
      interv[b] = ps.map(function (v, i) { return ((ps[(i + 1) % ps.length] - v) + 720) % 720; });
    });

    // ---------------------------------------------------------------- posiciona por ângulo do virabrequim
    var _v = new T.Vector3(0, 1, 0), _d = new T.Vector3();
    function setAngulo(theta, rpm) {
      crank.rotation.x = theta;
      var graus = (theta * 180 / Math.PI) % 720;
      pecas.forEach(function (o) {
        var phi = theta + o.c.thr * Math.PI / 180;
        var s = R * Math.cos(phi - o.beta) + Math.sqrt(Math.max(0, ROD * ROD - Math.pow(R * Math.sin(phi - o.beta), 2)));
        var yM = CY + R * Math.cos(phi), zM = R * Math.sin(phi);
        var yP = CY + s * Math.cos(o.beta), zP = s * Math.sin(o.beta);
        o.pistao.position.set(o.c.x, yP, zP);
        o.pistao.rotation.x = o.beta;
        o.biela.position.set(o.c.x, yM, zM);
        _d.set(0, yP - yM, zP - zM);
        if (_d.lengthSq() > 1e-12) o.biela.quaternion.setFromUnitVectors(_v, _d.normalize());
        // combustão no PMS de ignição
        var d2 = ((graus - o.fogo) % 720 + 720) % 720;
        var f = Math.max(0, Math.cos(d2 * Math.PI / 180));
        o.brilho.position.set(o.c.x, yP + (E.COMP - 0.012) * Math.cos(o.beta), zP + (E.COMP - 0.012) * Math.sin(o.beta));
        o.brilho.material.opacity = 0.85 * Math.pow(f, 12);
        o.brilho.scale.setScalar(0.6 + 0.8 * Math.pow(f, 10));
      });
      G.userData.theta = theta;
      return theta;
    }

    G.userData.setAngulo = setAngulo;
    G.userData.pistoes = pecas.map(function (o) { return o.pistao; });
    G.userData.dados = {
      nome: E.nome, sub: E.sub, plano: E.plano, planoRot: E.planoRot, valv: E.valv, rpm: E.rpm,
      BORE: E.BORE, STROKE: E.STROKE, ROD: E.ROD, COMP: E.COMP, DECK: DECK, CY: CY,
      throws: E.throws, sequencia: seq.map(function (s) { return s.cil; }),
      intervalos: interv, notaOrdem: E.notaOrdem
    };
    setAngulo(0, 0);
    return G;
  };
})();
