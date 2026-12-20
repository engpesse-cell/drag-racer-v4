// motor_vivo_lab.js — o V8 modelado em 3D (motor-vivo.html) dentro do painel do lab.
//
// Fonte do motor: /models/motor_v8_estudio.glb (o mesmo do tópico de modelagem 3D).
// A geometria NÃO é remontada aqui: usa-se o modelo, com o virabrequim girando no ângulo REAL
// que vem do engine_sim e efeitos colados nos pontos do próprio modelo (as 8 bocas de admissão).
//
// API da página:  MotorVivo.monta(box) / MotorVivo.atualiza({rpm, pedal, corte, angulo})
window.MotorVivo = (function () {
  var T = window.THREE;
  var montado = false, R = null, cena = null, cam = null, camBase = null, camAlvo = null;
  var motor = null, cascoMats = [], bocas = [], chamas = [], aneis = [], halo = null;
  var luzComb = null, eixo = null;
  var xray = 0.46, calor = 0, rpmSuave = 0, corteAnt = false, tExplosao = 0, relogio = 0, ultimoRender = 0;
  var MS_3D = 45;   // teto de ~22 fps no painel 3D: o simulador e o audio vem primeiro
  // ordem de combustão cross-plane (referência visual das 8 bocas)
  var ORDEM = [0, 3, 2, 1, 4, 7, 6, 5];

  function texturaFogo() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.22, 'rgba(255,240,200,0.95)');
    r.addColorStop(0.5, 'rgba(255,150,40,0.45)');
    r.addColorStop(1, 'rgba(255,80,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    var t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  var TEX = null;
  function spriteFogo(tam, cor) {
    TEX = TEX || texturaFogo();
    var m = new T.SpriteMaterial({ map: TEX, color: cor || 0xffd9a6, transparent: true,
                                   opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    var s = new T.Sprite(m); s.scale.set(tam, tam, 1); s.renderOrder = 14; return s;
  }

  function ambiente() {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#cfd9e4'); grd.addColorStop(0.45, '#78838f');
    grd.addColorStop(0.56, '#2b323b'); grd.addColorStop(1, '#080b0e');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.ellipse(140, 44, 95, 32, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(390, 66, 70, 24, 0, 0, 7); g.fill();
    var t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; return t;
  }

  function monta(box) {
    if (!T || !box || montado) return false;
    montado = true;
    var L = box.clientWidth || 900, A = box.clientHeight || 260;
    R = new T.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(1);
    R.setSize(L, A);
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    if (T.sRGBEncoding !== undefined) R.outputEncoding = T.sRGBEncoding;
    R.domElement.style.position = 'absolute'; R.domElement.style.inset = '0';
    R.domElement.style.width = '100%'; R.domElement.style.height = '100%';
    box.appendChild(R.domElement);

    cena = new T.Scene();
    var pm = new T.PMREMGenerator(R); pm.compileEquirectangularShader();
    cena.environment = pm.fromEquirectangular(ambiente()).texture;

    // piso escuro + anéis de luz + halo: o motor recorta em cima disso
    for (var i = 0; i < 3; i++) {
      var anel = new T.Mesh(new T.TorusGeometry(0.56 + i * 0.09, 0.0032, 8, 96),
        new T.MeshBasicMaterial({ color: i === 1 ? 0xff6a3d : 0xdfe8f2, transparent: true,
                                  opacity: 0.26 - i * 0.06, blending: T.AdditiveBlending, depthWrite: false }));
      anel.rotation.x = -Math.PI / 2; anel.position.y = -0.255 + i * 0.003;
      anel.userData.base = 0.26 - i * 0.06; anel.userData.dir = (i % 2 ? -1 : 1) * (0.5 + i * 0.3);
      cena.add(anel); aneis.push(anel);
    }
    // (sem halo: virava uma elipse cinza no fundo. O recorte vem do piso e dos anéis)

    cena.add(new T.HemisphereLight(0xe6eef7, 0x0c1015, 0.40));
    var spot = new T.SpotLight(0xffffff, 3.2, 9, Math.PI / 6.2, 0.7, 1.2);
    spot.position.set(-0.55, 1.55, 0.65); cena.add(spot);
    var rim = new T.DirectionalLight(0xffe4c2, 1.4); rim.position.set(1.1, 0.6, -1.2); cena.add(rim);
    var fill = new T.DirectionalLight(0xbdd2e6, 0.55); fill.position.set(1.2, 0.45, 0.9); cena.add(fill);
    luzComb = new T.PointLight(0xff8a3c, 0.0, 1.6, 2); luzComb.position.set(0, 0.06, 0); cena.add(luzComb);

    cam = new T.PerspectiveCamera(26, L / A, 0.005, 40);

    new T.GLTFLoader().load('/models/motor_v8_estudio.glb?v=4', function (g) {
      motor = g.scene;
      motor.traverse(function (o) {
        if (!o.isMesh) return;
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
            if (cascoMats.indexOf(m) < 0) cascoMats.push(m);
            if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.72;
            if (m.emissive) { m.emissive.setHex(0x000000); }
          });
        }
      });
      cena.add(motor);

      // O GLB é "de estúdio": traz um disco de fundo gigante que aparecia como uma elipse
      // cinza atrás do motor. Esconde qualquer malha maior que o próprio motor.
      {
        var cx0 = new T.Box3().setFromObject(motor);
        var d0 = cx0.getSize(new T.Vector3()).length();
        var esconder = [];
        motor.traverse(function (o) {
          if (!o.isMesh) return;
          var bb1 = new T.Box3().setFromObject(o);
          var d1 = bb1.getSize(new T.Vector3()).length();
          if (d1 > d0 * 0.85) esconder.push(o);
        });
        esconder.forEach(function (o) { o.visible = false; });
        window.__motorVivoEscondidos = esconder.length;
      }

      // virabrequim do próprio modelo gira com o ângulo real (visto pelo raio-x)
      motor.traverse(function (o) { if (o.name === 'virabrequim') eixo = o; });

      // as 8 bocas de admissão: cada uma vira um ponto de combustão pulsando
      var n = 0;
      motor.traverse(function (o) {
        if (o.name && o.name.indexOf('boca') === 0) {
          var p = o.getWorldPosition(new T.Vector3());
          var s = spriteFogo(0.042, 0xffb877);
          s.position.copy(p);
          cena.add(s);
          bocas.push({ sprite: s, off: ORDEM[n % 8] * Math.PI / 2, pos: p.clone() });
          n++;
        }
      });
      // chamas do escape (saem pelos dois lados quando o limitador corta)
      [-1, 1].forEach(function (lado, k) {
        var s = spriteFogo(0.17, 0xff7a2a);
        s.position.set(lado * 0.26, 0.02, lado * 0.10);
        cena.add(s); chamas.push({ sprite: s, fase: k * 0.5, lado: lado });
      });

      // enquadramento pela lente e pela caixa (painel é largo e baixo)
      var bb = new T.Box3(); var primeiro = true;
      motor.traverse(function (o) {
        if (!o.isMesh || !o.visible) return;
        var b1 = new T.Box3().setFromObject(o);
        if (primeiro) { bb.copy(b1); primeiro = false; } else bb.union(b1);
      });
      var centro = bb.getCenter(new T.Vector3());
      var tam = bb.getSize(new T.Vector3());
      var tanF = Math.tan((26 * Math.PI / 180) / 2);
      var dist = Math.max((tam.y * 0.5) / tanF, (tam.z * 0.5) / (tanF * Math.max(0.6, L / A))) * 1.44;
      var alvo = centro.clone(); alvo.y -= 0.014;
      cam.position.copy(alvo).add(new T.Vector3(-0.72, 0.42, -0.55).normalize().multiplyScalar(dist));
      cam.lookAt(alvo); cam.updateProjectionMatrix();
      camBase = cam.position.clone(); camAlvo = alvo.clone();
      aplicaXray(xray);
      window.__motorVivo = { tam: tam.toArray().map(function (v) { return +v.toFixed(3); }),
                             bocas: bocas.length, dist: +dist.toFixed(2), pronto: true };
    }, undefined, function (e) { window.__motorVivo = { erro: String(e) }; });

    addEventListener('resize', function () {
      if (!R) return;
      var w = box.clientWidth || 900, h = box.clientHeight || 260;
      R.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
    });
    return true;
  }

  function aplicaXray(v) {
    xray = v;
    cascoMats.forEach(function (m) {
      m.transparent = true; m.opacity = v; m.depthWrite = false;
      if (m.emissive) { m.emissive.setHex(0x1a2630); m.emissiveIntensity = 0.30; }
      m.needsUpdate = true;
    });
  }

  function atualiza(st) {
    if (!cena || !R) return;
    if (window.__sem3D) return;      // QA: mede o motor sem o custo do 3D
    var agora = performance.now() / 1000;
    var dt = Math.min(0.05, agora - (relogio || agora)); relogio = agora;
    rpmSuave += (Math.max(0, st.rpm || 0) - rpmSuave) * Math.min(1, dt * 9);
    var carga = Math.max(0.08, Math.min(1, st.pedal || 0));
    var cortou = !!st.corte;
    var theta = st.angulo || 0;

    if (eixo) eixo.rotation.x = theta;                 // virabrequim no ângulo real

    // cada cilindro acende no seu tempo (defasagem fixa = ordem de combustão)
    var acesos = 0, i, b;
    for (i = 0; i < bocas.length; i++) {
      b = bocas[i];
      var a = theta + b.off;
      var x = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      var fogo = x < 1.2 ? Math.pow(1 - x / 1.2, 2.4) : 0;
      if (cortou) fogo *= 0.05;                        // no corte não há chama no cilindro
      var alvo = fogo * (0.30 + 0.70 * carga);
      var m = b.sprite.material;
      m.opacity += (alvo - m.opacity) * Math.min(1, dt * 26);
      var esc = 0.028 + 0.058 * m.opacity;
      b.sprite.scale.set(esc, esc, 1);
      if (m.opacity > 0.05) acesos++;
    }

    // corte de giro: combustível cru no escape pegando fogo
    if (cortou && !corteAnt) tExplosao = 0.6;
    corteAnt = cortou;
    tExplosao = Math.max(0, tExplosao - dt);
    chamas.forEach(function (c) {
      var p = 0;
      if (tExplosao > 0) p = 0.55 + 0.45 * Math.sin(agora * 38 + c.fase * 6.283);
      if (cortou) p += 0.25 * Math.max(0, Math.sin(agora * 29 + c.fase * 3.1));
      var o = Math.max(0, Math.min(0.9, p * (0.45 + 0.8 * carga)));
      c.sprite.material.opacity += (o - c.sprite.material.opacity) * Math.min(1, dt * 20);
      var s2 = 0.11 + 0.20 * c.sprite.material.opacity;
      c.sprite.scale.set(s2, s2 * 1.3, 1);
    });

    // luz da combustão + calor do bloco
    var alvoCalor = Math.min(1, (rpmSuave / 7000) * 0.65 + carga * 0.55);
    calor += (alvoCalor - calor) * Math.min(1, dt * 1.8);
    luzComb.intensity = 0.6 * (acesos / Math.max(1, bocas.length)) * 3 + 0.12 * calor;
    luzComb.color.setRGB(1.0, 0.55 - 0.14 * calor, 0.24 - 0.10 * calor);
    for (i = 0; i < cascoMats.length; i++) {
      var mm = cascoMats[i];
      if (!mm.emissive) continue;
      mm.emissive.setRGB(0.16 * calor, 0.030 * calor, 0.006 * calor);
      mm.emissiveIntensity = 0.35 * calor + 0.10;
    }

    aneis.forEach(function (a) {
      a.rotation.z += a.userData.dir * dt * (0.3 + rpmSuave / 2600);
      a.material.opacity = a.userData.base * (0.5 + 0.5 * Math.min(1, rpmSuave / 2800));
    });

    // tremor de câmera em giro alto
    var tr = Math.min(1, Math.max(0, (rpmSuave - 1000) / 5500));
    var amp = 0.0030 * tr;
    if (camBase) {
      cam.position.copy(camBase);
      cam.position.x += Math.sin(agora * 43) * amp;
      cam.position.y += Math.sin(agora * 61 + 1.1) * amp * 0.7;
      cam.lookAt(camAlvo);
      cam.rotation.z = Math.sin(agora * 35) * amp * 0.6;
    }
    // o 3D não pode roubar o quadro do simulador: desenha no máximo ~22x por segundo
    var tms = performance.now();
    if (tms - ultimoRender >= MS_3D) { ultimoRender = tms; R.render(cena, cam); }
  }

  return {
    monta: monta, atualiza: atualiza,
    get montado() { return montado; },
    xray: aplicaXray,
    acesos: function () {
      var n = 0;
      for (var i = 0; i < bocas.length; i++) if (bocas[i].sprite.material.opacity > 0.05) n++;
      return n;
    }
  };
})();
