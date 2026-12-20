import io, re, sys

P = "/var/www/bancada/moto-v4.js"
s = open(P, encoding="utf-8").read()
n = 0
def rep(a, b, tag):
    global s, n
    assert s.count(a) == 1, "ANCORA NAO UNICA (%d): %s" % (s.count(a), tag)
    s = s.replace(a, b, 1); n += 1
    print("ok", tag)

# ---------------------------------------------------------------- 1) estado do trem real
rep("""  function passoFisica(dt) {
    var rpm = Math.max(FICHA.lenta, Math.min(FICHA.corte, S.rpm));""",
"""  // ================= TREM DE FORCA REAL (cambio manual) =================
  // moto-fisica.js: embreagem de capacidade limitada + 6 marchas na mao.
  // REGRA DO DONO (21/11): nada de embreagem automatica. Aqui SEMPRE mandamos
  // embManual, entao o ramo 'auto' do modulo nunca roda.
  var MF = (window.MOTO_FIS && window.MOTO_FIS.cria) ? window.MOTO_FIS : null;
  var MFst = MF ? MF.cria() : null;
  var embPuxada = false;      // Shift segurado = pedal no fundo
  var trocaQ = 0;             // -1/+1 pedido de marcha, consumido no 1o sub-passo
  var alvoFaixa = null;       // faixa desejada vinda do mouse (metros), null = reto
  var camModo = 1;            // 0 piloto, 1 perseguicao, 2 lateral, 3 drone
  var CAM_NOMES = ['PILOTO', 'PERSEGUICAO', 'LATERAL', 'DRONE'];
  var camPos = null, camTgt = null;

  function passoFisica(dt) {
    if (MF && MFst) return passoFisicaReal(dt);
    var rpm = Math.max(FICHA.lenta, Math.min(FICHA.corte, S.rpm));""", "delegate")

# ---------------------------------------------------------------- 2) passo real
rep("""    S.dist += S.v * dt;
    if (S.v * 3.6 > S.vMax) S.vMax = S.v * 3.6;
    return patinando;
  }""",
"""    S.dist += S.v * dt;
    if (S.v * 3.6 > S.vMax) S.vMax = S.v * 3.6;
    return patinando;
  }

  // Fisica da moto em modulo testado (Node: 7 casos). A malha NAO manda nada:
  // so leitura. 'dado manda, malha obedece' vale aqui tambem.
  function passoFisicaReal(dt) {
    var st = MFst;
    MF.passo(st, dt, {
      gas: S.pedal,
      trocar: trocaQ,
      alvoLane: alvoFaixa,
      embManual: embPuxada ? 0 : 1        // 1 = solta/engatada, 0 = no fundo
    });
    trocaQ = 0;
    S.v = st.v; S.rpm = MF.rpm(st); S.marcha = st.marcha; S.dist = st.dist;
    S.pitch = st.theta; S.emb = st.emb; S.slipFis = st.slipClutch || 0;
    S.avisoFis = st.aviso || ''; S.quedouFis = st.quedou || 0;
    // marcha lenta protegida: sem isso a moto "morre" e o jogador fica preso
    if (MF.rpm(st) < FICHA.lenta * 0.55) {
      st.we = FICHA.lenta * 2 * Math.PI / 60;
      if (st.v < 1.5) S.morreu = performance.now();
    }
    if (S.v * 3.6 > FICHA.vmaxEletronica) { S.v = FICHA.vmaxEletronica / 3.6; st.v = S.v; }
    if (S.v * 3.6 > S.vMax) S.vMax = S.v * 3.6;
    return Math.abs(st.slipClutch || 0) > 0.35;
  }""", "passoReal")

# ---------------------------------------------------------------- 3) teclas
rep("""  function tecla(e, down) {
    if (!S.aberto) return;
    var k = e.key;
    if (k === ' ' || k === 'w' || k === 'W' || k === 'ArrowUp') { gas = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 's' || k === 'S' || k === 'ArrowDown') { freando = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 'Escape') { fecha(); }
  }""",
"""  function tecla(e, down) {
    if (!S.aberto) return;
    var k = e.key;
    if (k === ' ' || k === 'w' || k === 'W' || k === 'ArrowUp') { gas = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 's' || k === 'S' || k === 'ArrowDown') { freando = down; e.preventDefault(); e.stopImmediatePropagation(); }
    // EMBREAGEM do jogador: segurar abre, soltar fecha. Nao existe automatica.
    if (k === 'Shift') { embPuxada = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (down && (k === 'q' || k === 'Q')) { trocaQ = -1; e.preventDefault(); }
    if (down && (k === 'e' || k === 'E')) { trocaQ = 1; e.preventDefault(); }
    if (down && (k === 'c' || k === 'C')) { trocaCam((camModo + 1) % 4); e.preventDefault(); }
    if (down && k >= '1' && k <= '4' && k.length === 1) { trocaCam(parseInt(k, 10) - 1); e.preventDefault(); }
    if (down && (k === 'r' || k === 'R')) {
      if (MFst) MFst.we = FICHA.lenta * 2 * Math.PI / 60;
      e.preventDefault();
    }
    if (down) fecharTutorial();
    if (k === 'Escape') { fecha(); }
  }

  function trocaCam(m) {
    camModo = ((m % 4) + 4) % 4;
    if (S.camHab) S.camHab.textContent = 'CAM ' + (camModo + 1) + ' ' + CAM_NOMES[camModo];
    if (S.camItens) for (var i = 0; i < S.camItens.length; i++) {
      S.camItens[i].style.borderColor = (i === camModo) ? '#e9a63e' : '#2a2f38';
      S.camItens[i].style.color = (i === camModo) ? '#e9a63e' : '#c9cdd4';
    }
    if (S.menuCam) S.menuCam.style.display = 'none';
  }""", "tecla")

# ---------------------------------------------------------------- 4) planos de camera
rep("""    var c = null;
    try { c = window.MOTO.cam(dt, tAbs); } catch (e) { return; }
    if (!c || !c.p) return;""",
"""    var c = null;
    try { c = window.MOTO.cam(dt, tAbs); } catch (e) { return; }
    if (!c || !c.p) return;

    // ---- PLANOS DE CAMERA (alinhado com o GPT em 17/11: 4 planos, C alterna,
    // 1-4 escolhe direto). O POV do piloto fica sem cockpit desenhado — por isso
    // o padrao aqui e' PERSEGUICAO: no POV a moto some da tela.
    if (camModo !== 0) {
      var fw = new T.Vector3(c.t.x - c.p.x, c.t.y - c.p.y, c.t.z - c.p.z);
      if (fw.lengthSq() > 1e-6) {
        fw.normalize();
        var rv = new T.Vector3().crossVectors(fw, new T.Vector3(0, 1, 0));
        if (rv.lengthSq() < 1e-6) rv.set(1, 0, 0); else rv.normalize();
        var px = c.p.x, py = c.p.y, pz = c.p.z, gx, gy, gz, tx, ty, tz;
        if (camModo === 1) {                 // perseguicao
          gx = px - fw.x * 3.6; gy = py + 1.45; gz = pz - fw.z * 3.6;
          tx = px + fw.x * 9; ty = py - 0.45; tz = pz + fw.z * 9;
        } else if (camModo === 2) {          // lateral de arrancada
          gx = px + rv.x * 4.8; gy = py + 0.35; gz = pz + rv.z * 4.8;
          tx = px + fw.x * 2.4; ty = py - 0.15; tz = pz + fw.z * 2.4;
        } else {                             // drone (mostra a empinada)
          gx = px - fw.x * 7.5; gy = py + 5.4; gz = pz - fw.z * 7.5;
          tx = px + fw.x * 7; ty = py - 0.9; tz = pz + fw.z * 7;
        }
        var kC = Math.min(1, dt * 6.5);
        if (!camPos) { camPos = { x: gx, y: gy, z: gz }; camTgt = { x: tx, y: ty, z: tz }; }
        camPos.x += (gx - camPos.x) * kC; camPos.y += (gy - camPos.y) * kC; camPos.z += (gz - camPos.z) * kC;
        camTgt.x += (tx - camTgt.x) * kC * 1.5; camTgt.y += (ty - camTgt.y) * kC * 1.5; camTgt.z += (tz - camTgt.z) * kC * 1.5;
        c = { p: camPos, t: camTgt, roll: (c.roll || 0) * 0.22, fov: (c.fov || 72) - 5 };
      }
    } else { camPos = null; camTgt = null; }""", "camera")

# ---------------------------------------------------------------- 5) UI gamer + tutorial
rep("""    S.pedais = [
      pedal('FREIO', 'left', function (v) { freando = v; }),
      pedal('GAS', 'right', function (v) { gas = v; })
    ];""",
"""    S.pedais = [
      pedal('FREIO', 'left', function (v) { freando = v; }),
      pedal('GAS', 'right', function (v) { gas = v; })
    ];
    montaUIgamer();""", "pedais")

# funcao montaUIgamer + tutorial, inserida antes de "// SENSACAO DE VELOCIDADE"
rep("""    // SENSACAO DE VELOCIDADE: desfoque nas bordas + vinheta que abrem com a""",
"""    // ---------------------------------------------------------- UI GAMER
    // 1) barra de EMBREAGEM + marcha (o jogador precisa VER o ponto de engate)
    // 2) botao de CAMERA com menu vertical (padrao do GPT: 44x44, borda direita)
    // 3) TUTORIAL que abre junto com o modo moto — e' tambem o gesto que libera
    //    o AudioContext (autoplay policy): sem gesto o motor fica mudo.
    function montaUIgamer() {
      if (S.uiPronta) return;
      S.uiPronta = true;

      var cx = document.createElement('div');
      cx.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:22px;z-index:130;' +
        'width:250px;display:none;flex-direction:column;gap:5px;pointer-events:none;' +
        'font:700 10px Mono,monospace;letter-spacing:.16em;color:#c9cdd4;text-transform:uppercase';
      cx.innerHTML = '<div style="display:flex;justify-content:space-between">' +
        '<span id="mEmbTxt">EMBR 0%</span><span id="mMarTxt">1a</span></div>';
      var trilho = document.createElement('div');
      trilho.style.cssText = 'height:7px;border:1px solid #2a2f38;background:rgba(16,18,23,.9);border-radius:4px;overflow:hidden';
      var barra = document.createElement('div');
      barra.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#e9a63e,#e0573e);transition:width .06s linear';
      trilho.appendChild(barra);
      cx.appendChild(trilho);
      document.body.appendChild(cx);
      S.painelEmb = cx; S.embBar = barra;
      S.embTxt = cx.querySelector('#mEmbTxt'); S.marTxt = cx.querySelector('#mMarTxt');

      // botao + menu de camera
      var b = document.createElement('div');
      b.setAttribute('role', 'button');
      b.style.cssText = 'position:fixed;top:16px;right:16px;z-index:131;width:44px;height:44px;' +
        'border:1px solid #2a2f38;background:rgba(16,18,23,.86);color:#c9cdd4;border-radius:10px;' +
        'display:none;align-items:center;justify-content:center;cursor:pointer;font:700 10px Mono,monospace';
      b.textContent = 'CAM';
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (S.menuCam) S.menuCam.style.display = (S.menuCam.style.display === 'block') ? 'none' : 'block';
      });
      document.body.appendChild(b);
      S.camBtn = b;

      var menu = document.createElement('div');
      menu.style.cssText = 'position:fixed;top:66px;right:16px;z-index:131;display:none;' +
        'flex-direction:column;gap:4px;font:700 10px Mono,monospace;letter-spacing:.12em';
      S.camItens = [];
      for (var i = 0; i < 4; i++) {
        (function (idx) {
          var it = document.createElement('div');
          it.style.cssText = 'padding:9px 12px;min-width:132px;border:1px solid #2a2f38;' +
            'background:rgba(16,18,23,.92);color:#c9cdd4;border-radius:8px;cursor:pointer;' +
            'display:flex;justify-content:space-between;gap:10px';
          it.innerHTML = '<span>' + CAM_NOMES[idx] + '</span><span>' + (idx + 1) + '</span>';
          it.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); trocaCam(idx); });
          menu.appendChild(it); S.camItens.push(it);
        })(i);
      }
      document.body.appendChild(menu);
      S.menuCam = menu;
      trocaCam(camModo);

      // tutorial de entrada
      var tut = document.createElement('div');
      tut.style.cssText = 'position:fixed;inset:0;z-index:200;display:none;align-items:center;' +
        'justify-content:center;background:rgba(8,9,12,.86);backdrop-filter:blur(3px)';
      var caixa = document.createElement('div');
      caixa.style.cssText = 'width:min(560px,92vw);background:#111318;border:1px solid #2a2f38;' +
        'border-radius:14px;padding:22px 24px;color:#e6e8ec;font:400 13px/1.55 system-ui,sans-serif';
      caixa.innerHTML =
        '<div style="font:700 11px Mono,monospace;letter-spacing:.24em;color:#e9a63e">MODO MOTO · SUZUKI HAYABUSA 1340</div>' +
        '<h2 style="margin:8px 0 14px;font:600 20px system-ui,sans-serif;color:#fff">Como pilotar</h2>' +
        '<table style="width:100%;border-collapse:collapse;font:400 12.5px/1.9 Mono,monospace;color:#c9cdd4">' +
        '<tr><td style="color:#e9a63e;width:120px">W / \\u2191</td><td>acelerar</td></tr>' +
        '<tr><td style="color:#e9a63e">S / \\u2193</td><td>frear</td></tr>' +
        '<tr><td style="color:#e9a63e">SHIFT</td><td>embreagem \\u2014 segure para abrir, solte devagar</td></tr>' +
        '<tr><td style="color:#e9a63e">Q / E</td><td>marcha abaixo / acima</td></tr>' +
        '<tr><td style="color:#e9a63e">A D / \\u2190 \\u2192</td><td>inclinar</td></tr>' +
        '<tr><td style="color:#e9a63e">C / 1\\u20134</td><td>c\\u00e2mera: piloto, persegui\\u00e7\\u00e3o, lateral, drone</td></tr>' +
        '<tr><td style="color:#e9a63e">R</td><td>partida do motor</td></tr>' +
        '</table>' +
        '<p style="margin:14px 0 0;color:#9aa2ad;font-size:12.5px">Largada: 1\\u00aa engatada, SHIFT segurado, ' +
        'gire at\\u00e9 ~8.000 rpm e solte a embreagem devagar. Soltar de uma vez levanta a frente e a moto tomba para tr\\u00e1s. ' +
        '<b style="color:#e6e8ec">C\\u00e2mbio manual de verdade: n\\u00e3o existe troca autom\\u00e1tica.</b></p>' +
        '<div id="mSom" style="margin-top:10px;font:400 11px Mono,monospace;color:#7ee787">som: verificando\\u2026</div>';
      var bt = document.createElement('div');
      bt.setAttribute('role', 'button');
      bt.style.cssText = 'margin-top:18px;padding:12px 18px;background:#e9a63e;color:#0d0f13;' +
        'font:700 12px Mono,monospace;letter-spacing:.18em;border-radius:9px;cursor:pointer;' +
        'display:inline-block;text-align:center';
      bt.textContent = 'COME\\u00c7AR';
      bt.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        // gesto do usuario: e' AQUI que o AudioContext destrava
        try { if (window.Som && window.Som.ligaAudio) window.Som.ligaAudio(); } catch (eS) {}
        fecharTutorial();
      });
      caixa.appendChild(bt);
      tut.appendChild(caixa);
      document.body.appendChild(tut);
      S.tut = tut; S.tutSom = caixa.querySelector('#mSom');
    }

    function fecharTutorial() {
      if (S.tut && S.tut.style.display !== 'none') S.tut.style.display = 'none';
    }

    function mostraUI(v) {
      var d = v ? 'flex' : 'none';
      if (S.painelEmb) S.painelEmb.style.display = d;
      if (S.camBtn) S.camBtn.style.display = v ? 'flex' : 'none';
      if (!v && S.menuCam) S.menuCam.style.display = 'none';
      if (v && S.tut && !S.tutVisto) { S.tut.style.display = 'flex'; S.tutVisto = true; }
    }

    // SENSACAO DE VELOCIDADE: desfoque nas bordas + vinheta que abrem com a""", "UIgamer")

# ---------------------------------------------------------------- 6) mostrar/esconder
rep("""    (S.pedais || []).forEach(function (b) { b.style.display = 'flex'; });""",
"""    (S.pedais || []).forEach(function (b) { b.style.display = 'flex'; });
    mostraUI(true);""", "abreUI")

rep("""    (S.pedais || []).forEach(function (b) { b.style.display = 'none'; });""",
"""    (S.pedais || []).forEach(function (b) { b.style.display = 'none'; });
    mostraUI(false);""", "fechaUI")

# ---------------------------------------------------------------- 7) HUD embreagem no laco
rep("""    tocaSom(dt);
    tentaSom();""",
"""    // HUD: embreagem + marcha (leitura do trem real) e estado do som
    if (S.embBar) {
      var pct = Math.round((1 - (S.emb === undefined ? 1 : S.emb)) * 100);
      S.embBar.style.width = pct + '%';
      if (S.embTxt) S.embTxt.textContent = 'EMBR ' + pct + '%';
      if (S.marTxt) S.marTxt.textContent = S.marcha + 'a';
    }
    if (S.tutSom && S.tut && S.tut.style.display !== 'none') {
      S.tutSom.textContent = 'som: ' + (S.som.estado || '?');
      S.tutSom.style.color = (S.som.estado.indexOf('ok') === 0) ? '#7ee787' : '#e0573e';
    }

    tocaSom(dt);
    tentaSom();""", "hudEmb")

# ---------------------------------------------------------------- 8) mais tentativas de audio
rep("""        (S.som.tentativas || 0) < 6 && window.Som && window.Som.carrega &&""",
"""        (S.som.tentativas || 0) < 40 && window.Som && window.Som.carrega &&""", "tentSom")
rep("""          (S.som.tentAudio || 0) < 12 && performance.now() - (S.som.ultAudio || 0) >= 1000) {""",
"""          (S.som.tentAudio || 0) < 60 && performance.now() - (S.som.ultAudio || 0) >= 1000) {""", "tentCtx")

open(P, "w", encoding="utf-8").write(s)
print("PATCHES:", n)

# ---------------------------------------------------------------- antigo.html
H = "/var/www/bancada/antigo.html"
h = open(H, encoding="utf-8").read()
if "moto-fisica.js" not in h:
    assert 'moto-v4.js?v=20' in h
    h = h.replace('<script src="moto-v4.js?v=20">',
                  '<script src="moto-fisica.js?v=1"></script>\n<script src="moto-v4.js?v=21">', 1)
else:
    h = h.replace('moto-v4.js?v=20', 'moto-v4.js?v=21')
open(H, "w", encoding="utf-8").write(h)
print("antigo.html:", [l for l in h.split("\n") if "moto" in l and "script" in l])
