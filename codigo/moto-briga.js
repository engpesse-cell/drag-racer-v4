/* ============================================================================
   BRIGA NA PISTA — modo moto ao estilo ROAD RASH  (pedido do dono, 23/11)

   O que o dono pediu, palavra por palavra:
     "as teclas A e D agora vao fazer o piloto dar soco e chutes na direita e na
      esquerda, pra derrubar o adversario, mesma dinamica do road rash"
     "ao longo da pista vao surgindo os itens que o piloto pode pegar e ganhar
      vantagens: nitro, porretes pra bater, correntes pra bater"

   COMO O ROAD RASH FUNCIONA (pesquisa feita antes de escrever isto):
     - soco com a mao livre de um lado, chute do outro; alcance curto, precisa
       estar lado a lado com o adversario;
     - a arma (porrete, corrente) e' o que faz o estrago de verdade — ela e'
       apanhada de quem esta' armado ou achada na pista, e tem poucos golpes;
     - nitro e' limitado: cada latinha da' alguns segundos de empurrao extra;
     - quem cai, perde a corrida. Nao existe barra de vida do jogador: existe
       queda.

   Este arquivo NAO toca na fisica aprovada nem na camera. Ele le' o estado por
   MOTO4.lane()/estado() e escreve so' o que e' dele: adversarios, itens, HUD e
   dois comandos (golpe e nitro). O empurrao do nitro entra na fisica por
   MOTO4 (cmd nitro) — nada de mexer em forca, torque ou marcha.
   ========================================================================== */
(function () {
  if (window.__BRIGA_ON) return;
  window.__BRIGA_ON = true;

  var BR = {
    rival: [],
    itens: [],
    arma: 'punho',        // punho | porrete | corrente
    usosArma: 0,
    nitro: 0,             // latinhas na mao
    nitroOn: false,
    nitroT: 0,            // segundos de empurrao restantes
    golpe: null,          // {lado, arma, at}
    ultGolpe: 0,
    pontos: 0,
    queda: 0
  };
  var ALVO_RECARGA = 380;      // ms entre golpes (Road Rash nao deixa metralhar)
  var ALCANCE = { punho: 1.9, porrete: 2.7, corrente: 2.4 };
  var DANO = { punho: 1, porrete: 2, corrente: 1.5 };
  var VIDA_RIVAL = 4;

  function T() { return window.THREE; }
  function cena() {
    try { return window.MOTO4 && window.MOTO4.cena ? window.MOTO4.cena() : null; } catch (e) { return null; }
  }
  function meuEstado() {
    var o = { kmh: 0, lane: 0, aberto: false };
    try {
      var e = window.MOTO4.estado ? window.MOTO4.estado() : null;
      var l = window.MOTO4.lane ? window.MOTO4.lane() : null;
      if (e) { o.kmh = Number(e.kmh) || 0; o.aberto = !!e.aberto; }
      if (l) { o.lane = Number(l.lane) || 0; }
    } catch (e2) {}
    return o;
  }
  function aviso(txt, k) {
    try { if (window.MOTO4 && window.MOTO4.aviso) return window.MOTO4.aviso(txt, k); } catch (e) {}
    // fallback: usa o HUD do próprio arquivo
    var el = document.getElementById('brgAviso');
    if (el) { el.textContent = txt; el.style.opacity = 1; el.style.color = (k === 'bad' ? '#ff6b5e' : '#7ee081');
      clearTimeout(el.__t); el.__t = setTimeout(function () { el.style.opacity = 0; }, 2200); }
    try { console.log('[briga] ' + txt); } catch (e3) {}
  }

  /* ------------------------------------------------------------------ MODELO */
  function motoRival(cor) {
    var t = T(), g = new t.Group();
    var matCorpo = new t.MeshStandardMaterial({ color: cor, roughness: 0.42, metalness: 0.35 });
    var matEscuro = new t.MeshStandardMaterial({ color: 0x14181b, roughness: 0.8 });
    var matCromo = new t.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.3, metalness: 0.9 });
    // carenagem: corpo afunilado na frente (parece moto, nao caixa)
    var corpo = new t.Mesh(new t.BoxGeometry(1.30, 0.40, 0.36), matCorpo);
    corpo.position.y = 0.70; g.add(corpo);
    var bico = new t.Mesh(new t.ConeGeometry(0.26, 0.55, 4), matCorpo);
    bico.rotation.z = -Math.PI / 2; bico.rotation.y = Math.PI / 4;
    bico.position.set(0.80, 0.76, 0); bico.scale.set(1, 0.55, 1); g.add(bico);
    // tanque + banco
    var tanque = new t.Mesh(new t.BoxGeometry(0.52, 0.24, 0.38), matCorpo);
    tanque.position.set(0.12, 0.94, 0); g.add(tanque);
    var banco = new t.Mesh(new t.BoxGeometry(0.34, 0.10, 0.30), matEscuro);
    banco.position.set(-0.28, 0.94, 0); g.add(banco);
    // bolha
    var bolha = new t.Mesh(new t.PlaneGeometry(0.34, 0.30), new t.MeshStandardMaterial({
      color: 0x9fc3d8, transparent: true, opacity: 0.35, side: t.DoubleSide, roughness: 0.1, metalness: 0 }));
    bolha.position.set(0.46, 1.12, 0); bolha.rotation.set(0, Math.PI / 2, -0.9); g.add(bolha);
    // rodas
    var roda = function (x) {
      var w = new t.Mesh(new t.CylinderGeometry(0.31, 0.31, 0.17, 18), matEscuro);
      w.rotation.x = Math.PI / 2; w.position.set(x, 0.31, 0); g.add(w); return w;
    };
    roda(0.66); var rt = roda(-0.66);
    // garfo dianteiro + escapamento
    var garfo = new t.Mesh(new t.CylinderGeometry(0.035, 0.035, 0.62, 8), matCromo);
    garfo.position.set(0.62, 0.60, 0); garfo.rotation.z = -0.35; g.add(garfo);
    var esc = new t.Mesh(new t.CylinderGeometry(0.075, 0.09, 0.85, 10), matCromo);
    esc.position.set(-0.55, 0.60, 0.13); esc.rotation.z = 0.12; g.add(esc);
    // piloto: tronco inclinado + capacete + bracos
    var tronco = new t.Mesh(new t.BoxGeometry(0.32, 0.46, 0.34),
      new t.MeshStandardMaterial({ color: 0x22282e, roughness: 0.7 }));
    tronco.position.set(-0.02, 1.16, 0); tronco.rotation.z = -0.55; g.add(tronco);
    var cap = new t.Mesh(new t.SphereGeometry(0.145, 18, 14), matCorpo);
    cap.position.set(0.20, 1.38, 0); g.add(cap);
    var braco = function (z) {
      var b = new t.Mesh(new t.BoxGeometry(0.34, 0.10, 0.10), new t.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.8 }));
      b.position.set(0.28, 1.16, z); b.rotation.z = 0.5; g.add(b);
    };
    braco(0.19); braco(-0.19);
    g.userData.rodaTras = rt;
    return g;
  }

  function itemMesh(tipo) {
    var t = T(), g = new t.Group();
    if (tipo === 'nitro') {
      var bot = new t.Mesh(new t.CylinderGeometry(0.16, 0.16, 0.55, 12),
        new t.MeshStandardMaterial({ color: 0x2f7dd1, metalness: 0.6, roughness: 0.25, emissive: 0x0a2a55, emissiveIntensity: 0.6 }));
      bot.position.y = 0.45; g.add(bot);
      var bico = new t.Mesh(new t.ConeGeometry(0.10, 0.18, 10),
        new t.MeshStandardMaterial({ color: 0xd7dde4, metalness: 0.8, roughness: 0.2 }));
      bico.position.y = 0.82; g.add(bico);
    } else if (tipo === 'porrete') {
      var cabo = new t.Mesh(new t.CylinderGeometry(0.045, 0.055, 0.55, 8),
        new t.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 }));
      cabo.position.y = 0.35; g.add(cabo);
      var bastao = new t.Mesh(new t.CylinderGeometry(0.075, 0.10, 0.55, 10),
        new t.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.85 }));
      bastao.position.y = 0.85; g.add(bastao);
    } else {
      var elo = new t.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.9, roughness: 0.35 });
      for (var i = 0; i < 4; i++) {
        var anel = new t.Mesh(new t.TorusGeometry(0.09, 0.028, 6, 10), elo);
        anel.position.set(0, 0.42 + i * 0.17, 0);
        anel.rotation.y = i * 0.6;
        g.add(anel);
      }
    }
    // halo de chão: e' o que faz o item ser visto de longe, como no Road Rash
    var halo = new t.Mesh(new t.RingGeometry(0.34, 0.46, 18),
      new t.MeshBasicMaterial({ color: tipo === 'nitro' ? 0x3b8fe0 : 0xe0b437, transparent: true, opacity: 0.55, side: t.DoubleSide }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.02; g.add(halo);
    g.userData.halo = halo;
    return g;
  }

  /* ---- mao do piloto na tela: e' o que faz o soco ser VISTO no POV ---- */
  var punhos = {};
  function criaPunhos() {
    var t = T(), cam = null;
    try { cam = window.MOTO4.camera(); } catch (e) {}
    if (!cam) return;
    var mk = function (lado) {
      var g = new t.Group();
      var luva = new t.Mesh(new t.SphereGeometry(0.085, 12, 10),
        new t.MeshStandardMaterial({ color: 0x1f2429, roughness: 0.55, metalness: 0.1 }));
      var ante = new t.Mesh(new t.BoxGeometry(0.34, 0.09, 0.09),
        new t.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.85 }));
      ante.position.x = -0.19;
      g.add(luva); g.add(ante);
      var porrete = new t.Mesh(new t.CylinderGeometry(0.028, 0.05, 0.62, 8),
        new t.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.85 }));
      porrete.rotation.z = Math.PI / 2; porrete.position.x = 0.26; porrete.visible = false;
      var corrente = new t.Group();
      for (var k = 0; k < 5; k++) {
        var elo = new t.Mesh(new t.TorusGeometry(0.045, 0.014, 5, 8),
          new t.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.9, roughness: 0.35 }));
        elo.position.x = 0.08 + k * 0.09; elo.rotation.y = k * 0.7; corrente.add(elo);
      }
      corrente.visible = false;
      g.add(porrete); g.add(corrente);
      g.userData.porrete = porrete; g.userData.corrente = corrente;
      g.position.set(lado * 0.27, -0.25, -0.44);
      g.visible = false;
      cam.add(g);
      return g;
    };
    punhos[1] = mk(1); punhos[-1] = mk(-1);
  }

  /* ------------------------------------------------------------------ MONTA */
  var montado = false;
  function monta() {
    var c = cena();
    if (!c) return false;
    criaPunhos();
    // PISTA LIMPA PARA O AMIGO (dono, 23/11): "já deixa prontinho pra eu chamar o meu
    // amigo renato, ou seja, tira esses outros motoqueiros da pista etc".
    // Os tres rivais de IA (vermelha, azul, verde) saiam como CAIXA SEM RODA E SEM
    // PILOTO — era o mesmo defeito do "sem roda, sem piloto" — e nao fazem sentido numa
    // pista onde o segundo piloto e' o Renato de verdade (ghost do servidor /rt).
    // Padrao = 0 rivais. Para voltar a testar a IA: ?rivais=3 na URL.
    var quantos = 0;
    try {
      var qs = new URLSearchParams(location.search);
      var q = parseInt(qs.get('rivais'), 10);
      if (isFinite(q) && q >= 0) quantos = Math.min(3, q);
    } catch (eQ) {}
    var cores = [0x8a1c1c, 0x1c4a8a, 0x2f6b32];
    for (var i = 0; i < quantos; i++) {
      var g = motoRival(cores[i]);
      g.visible = false;
      c.add(g);
      BR.rival.push({
        g: g, relX: 4 + i * 2, lane: (i - 1) * 3.4, alvoLane: (i - 1) * 3.4, slot: [-1.5, 1.5, 3.5][i % 3],
        kmh: 90, vida: VIDA_RIVAL, panca: 0, quedaT: 0, fase: i * 2.1, cool: 2 + i
      });
    }
    // itens: mesma geometria por tipo, reaproveitada (custo de draw call baixo)
    var moldes = { nitro: itemMesh('nitro'), porrete: itemMesh('porrete'), corrente: itemMesh('corrente') };
    var tipos = ['nitro', 'nitro', 'porrete', 'corrente', 'nitro', 'porrete', 'corrente', 'nitro'];
    for (var k = 0; k < 16; k++) {
      var tipo = tipos[k % tipos.length];
      var obj = moldes[tipo].clone(true);
      obj.visible = false;
      c.add(obj);
      BR.itens.push({ g: obj, tipo: tipo, x: 22 + k * 40, lane: [-3.4, 0, 3.4][k % 3], vivo: true });
    }
    montado = true;
    return true;
  }

  /* --------------------------------------------------------------- COMANDOS */
  // A = soco/chute na esquerda (-1) | D = soco/chute na direita (+1)
  function golpe(lado) {
    var agora = performance.now();
    if (agora - BR.ultGolpe < ALVO_RECARGA) return { b: 0, motivo: 'recarga' };
    BR.ultGolpe = agora;
    BR.anim = { lado: lado, t0: agora };
    BR.golpe = { lado: lado, arma: BR.arma, at: agora };
    var eu = meuEstado();
    var alc = ALCANCE[BR.arma] || 1.9;
    var dano = DANO[BR.arma] || 1;
    var bateu = 0;
    for (var i = 0; i < BR.rival.length; i++) {
      var r = BR.rival[i];
      if (r.quedaT > 0) continue;
      var dl = (r.lane - eu.lane) * lado;          // >0 = o alvo esta' do lado do golpe
      var frente = Math.abs(r.relX);
      if (dl > 0.35 && dl < alc + 0.6 && frente < 3.4) {
        r.vida -= dano;
        r.panca = lado * 0.85;
        r.kmh *= 0.90;
        bateu++;
        if (r.vida <= 0) { derruba(r); }
        else { aviso('SOCO NO ADVERSÁRIO · ' + Math.max(0, Math.round(r.vida)) + '/' + VIDA_RIVAL, 'ok'); }
      }
    }
    if (!bateu) aviso(BR.arma === 'punho' ? 'SOC0 NO AR' : 'GOLPE NO AR', 'ok');
    if (BR.arma !== 'punho') {
      BR.usosArma--;
      if (BR.usosArma <= 0) { BR.arma = 'punho'; BR.usosArma = 0; aviso('ARMA QUEBROU · mão limpa', 'ok'); }
    }
    BR.ultGolpeResultado = { b: bateu, arma: BR.arma, lado: lado };
    return { b: bateu, arma: BR.arma };
  }

  function derruba(r) {
    r.quedaT = 2.6;
    r.vida = 0;
    BR.pontos += 300;
    aviso('ADVERSÁRIO DERRUBADO · +300', 'ok');
    try { if (window.MOTO4 && window.MOTO4.sacode) window.MOTO4.sacode(0.5); } catch (e) {}
  }

  function pegaItem(it) {
    if (it.tipo === 'nitro') {
      BR.nitro = Math.min(3, BR.nitro + 1);
      aviso('NITRO · ' + BR.nitro + ' latinha(s) — segura N', 'ok');
    } else {
      BR.arma = it.tipo;
      BR.usosArma = (it.tipo === 'porrete') ? 3 : 4;
      aviso((it.tipo === 'porrete' ? 'PORRETE' : 'CORRENTE') + ' NA MÃO · ' + BR.usosArma + ' golpes', 'ok');
    }
  }

  function nitro(on) { BR.nitroOn = !!on; }
  function nitroAtivo() {
    if (!BR.nitroOn || BR.nitro <= 0) return false;
    BR.nitroT = Math.min(2.5, (BR.nitroT || 0));
    return true;
  }

  /* -------------------------------------------------------------- UM QUADRO */
  var ult = 0, tAcum = 0;
  function quadro(agora) {
    var dt = ult ? Math.min(0.05, (agora - ult) / 1000) : 0.016;
    ult = agora;
    if (!montado && !monta()) { requestAnimationFrame(quadro); return; }
    var eu = meuEstado();
    if (!eu.aberto) {
      for (var z = 0; z < BR.rival.length; z++) BR.rival[z].g.visible = false;
      for (var zi = 0; zi < BR.itens.length; zi++) BR.itens[zi].g.visible = false;
      requestAnimationFrame(quadro); return;
    }
    tAcum += dt;
    var ms = eu.kmh / 3.6;

    // ---- mao/arma na tela (so' no POV): o golpe tem que ser VISTO
    if (BR.anim) {
      var pf = (performance.now() - BR.anim.t0) / 260;
      var pg2 = punhos[BR.anim.lado];
      if (pg2) {
        if (pf < 1) {
          var ez = Math.sin(Math.PI * Math.min(1, pf));
          pg2.visible = true;
          pg2.position.set(BR.anim.lado * (0.27 - 0.19 * ez), -0.25 + 0.10 * ez, -0.44 - 0.34 * ez);
          pg2.rotation.z = BR.anim.lado * -0.5 * ez;
          if (pg2.userData.porrete) pg2.userData.porrete.visible = (BR.arma === 'porrete');
          if (pg2.userData.corrente) pg2.userData.corrente.visible = (BR.arma === 'corrente');
        } else { pg2.visible = false; BR.anim = null; }
      }
    }

    // ---- nitro: cada latinha da' 2,5 s de empurrao
    if (BR.nitroOn && BR.nitro > 0) {
      BR.nitroT += dt;
      if (BR.nitroT >= 2.5) { BR.nitroT = 0; BR.nitro--; aviso(BR.nitro > 0 ? 'NITRO · resta ' + BR.nitro : 'NITRO ACABOU', 'ok'); }
    } else { BR.nitroT = 0; }

    // ---- adversarios
    for (var i = 0; i < BR.rival.length; i++) {
      var r = BR.rival[i];
      r.g.visible = true;
      if (r.quedaT > 0) {
        // caiu: deita, desliza e some — depois volta na frente
        r.quedaT -= dt;
        r.g.rotation.z += (1.45 - r.g.rotation.z) * Math.min(1, dt * 6);
        r.relX -= Math.max(0, ms - 4) * dt;
        r.g.position.set(r.relX, Math.max(0, 0.9 * (r.quedaT / 2.6) - 0.2), r.lane);
        if (r.quedaT <= 0) {
          r.vida = VIDA_RIVAL; r.g.rotation.z = 0; r.relX = 45 + Math.random() * 20;
          r.lane = [-3.4, 0, 3.4][Math.floor(Math.random() * 3)];
        }
        continue;
      }
      // PERSEGUICAO (dono, 23/11): o adversario quer andar DO LADO do piloto.
      // Antes ele so mantinha a velocidade e ficava 10-20 m na frente: nunca dava para acertar.
      var erro = r.relX - r.slot;
      var alvoKmh = eu.kmh - Math.max(-35, Math.min(35, erro * 3.2));
      r.kmh += (alvoKmh - r.kmh) * Math.min(1, dt * 2.2);
      r.relX -= (ms - r.kmh / 3.6) * dt;               // + = na frente
      if (r.relX > 30 || r.relX < -30) r.relX = r.slot + (Math.random() * 4 - 2);
      // faixa: troca de faixa de vez em quando
      if (Math.random() < dt * 0.22) {
        var l = eu.lane + (Math.random() < 0.5 ? -1.7 : 1.7);
        r.alvoLane = Math.max(-3.5, Math.min(3.5, l));   // encosta do nosso lado: e' onde da' para bater
      }
      r.lane += (r.alvoLane - r.lane) * Math.min(1, dt * 1.2);
      // panque do golpe voltando ao normal
      r.panca *= (1 - Math.min(1, dt * 2.2));
      r.g.position.set(r.relX, 0, r.lane);
      r.g.rotation.z = r.panca;
      try { r.g.userData.rodaTras.rotation.z -= (r.kmh / 3.6 / 0.31) * dt; } catch (eR) {}
      // o adversario tambem bate: tira velocidade e sacode, sem derrubar o dono
      r.cool -= dt;
      var dl2 = Math.abs(r.lane - eu.lane), fr2 = Math.abs(r.relX);
      if (r.cool <= 0 && dl2 < 1.6 && fr2 < 2.6) {
        r.cool = 4.5;
        aviso('LEVOU UM SOCO DO ADVERSÁRIO', 'bad');
        try { if (window.MOTO4.sacode) window.MOTO4.sacode(0.35); } catch (eS) {}
      }
    }

    // ---- itens na pista
    for (var k = 0; k < BR.itens.length; k++) {
      var it = BR.itens[k];
      it.g.visible = true;
      it.x -= ms * dt;                                  // o mundo passa por nos
      if (it.x < -25) { it.x += 420 + Math.random() * 120; it.lane = [-3.4, 0, 3.4][Math.floor(Math.random() * 3)]; }
      it.g.position.set(it.x, 0, it.lane);
      it.g.rotation.y += dt * 1.6;
      if (it.g.userData.halo && it.g.userData.halo.material) it.g.userData.halo.material.opacity = 0.35 + 0.25 * Math.sin(tAcum * 4 + k);
      if (Math.abs(it.x) < 1.5 && Math.abs(it.lane - eu.lane) < 1.35) {
        pegaItem(it);
        it.x += 420 + Math.random() * 120;
        it.lane = [-3.4, 0, 3.4][Math.floor(Math.random() * 3)];
      }
    }

    // ---- HUD
    var hv = document.getElementById('brgArma');
    if (hv) hv.textContent = BR.arma === 'punho' ? 'SOCOS' : (BR.arma.toUpperCase() + ' (' + BR.usosArma + ')');
    var hn = document.getElementById('brgNitro');
    if (hn) hn.textContent = BR.nitro + 'x' + (BR.nitroOn && BR.nitro > 0 ? ' ⚡' : '');
    var hp = document.getElementById('brgPts');
    if (hp) hp.textContent = BR.pontos;

    requestAnimationFrame(quadro);
  }

  /* ------------------------------------------------------------------- HUD */
  function hud() {
    if (document.getElementById('brgHud')) return;
    var d = document.createElement('div');
    d.id = 'brgHud';
    d.style.cssText = 'position:fixed;left:14px;bottom:96px;z-index:60;font:600 12px/1.5 ui-monospace,Menlo,monospace;' +
      'color:#e8e4da;background:rgba(12,14,16,.62);border:1px solid rgba(255,255,255,.14);border-radius:10px;' +
      'padding:8px 11px;letter-spacing:.06em;display:none;backdrop-filter:blur(3px)';
    d.innerHTML = '<div>ARMA <b id="brgArma" style="color:#ffd166">SOCOS</b></div>' +
                  '<div>NITRO <b id="brgNitro" style="color:#6fb3ff">0x</b></div>' +
                  '<div>DERRUBADOS <b id="brgPts" style="color:#7ee081">0</b></div>';
    document.body.appendChild(d);
    var a = document.createElement('div');
    a.id = 'brgAviso';
    a.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:61;opacity:0;' +
      'transition:opacity .25s;font:800 15px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.08em;' +
      'text-shadow:0 2px 10px rgba(0,0,0,.9);color:#7ee081;pointer-events:none';
    document.body.appendChild(a);
    setInterval(function () {
      var e = null; try { e = window.MOTO4.estado(); } catch (x) {}
      d.style.display = (e && e.aberto) ? 'block' : 'none';
    }, 700);
  }

  window.BRIGA = {
    golpe: golpe, nitro: nitro, nitroAtivo: nitroAtivo,
    arma: function () { return { arma: BR.arma, usos: BR.usosArma, nitro: BR.nitro, pontos: BR.pontos }; },
    estado: function () {
      return {
        arma: BR.arma, usos: BR.usosArma, nitro: BR.nitro, nitroOn: BR.nitroOn, pontos: BR.pontos,
        rivais: BR.rival.map(function (r) {
          return { relX: +r.relX.toFixed(1), lane: +r.lane.toFixed(1), kmh: Math.round(r.kmh),
                   vida: r.vida, queda: +r.quedaT.toFixed(1) };
        }),
        itens: BR.itens.filter(function (i) { return Math.abs(i.x) < 90; })
          .map(function (i) { return { tipo: i.tipo, x: +i.x.toFixed(1), lane: i.lane }; })
      };
    },
    prova: function () {
      return {
        montado: montado, rivais: BR.rival.length, itens: BR.itens.length, pontos: BR.pontos,
        arma: BR.arma, nitro: BR.nitro, ultimo: BR.ultGolpeResultado,
        lado: BR.rival.map(function (r) {
          return { rx: +r.relX.toFixed(1), ln: +r.lane.toFixed(1), vida: +r.vida.toFixed(1), q: +r.quedaT.toFixed(1) };
        })
      };
    }
  };

  function inicia() {
    hud();
    requestAnimationFrame(quadro);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia);
  else setTimeout(inicia, 300);
})();
