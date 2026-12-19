/* interior.js — cockpit por carro, construído em código a partir das fotos
   reais. Começa pelo BMW E36 (referência: painel preto com cluster de 4
   mostradores iluminado em âmbar, volante de 4 raios com cubo redondo,
   console inclinado para o motorista, saídas de ar de lâminas horizontais).

   Cada peça é desenhada com medida em metro e ancorada na caixa do carro,
   então o POV fica no lugar certo sem "colar" dois arquivos.                */

(function () {
  'use strict';

  function faceCluster(tipo, maxRpm, maxKmh, cor) {
    var S = 256;
    var cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var g = cv.getContext('2d');
    // fundo preto com leve vinheta
    g.fillStyle = '#07080a'; g.fillRect(0, 0, S, S);
    var grad = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
    grad.addColorStop(0, 'rgba(30,26,20,.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, S, S);

    var cx = S / 2, cy = S / 2, R = S * 0.40;
    var a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;   // arco de ~260°
    // marcas
    var passos = tipo === 'rpm' ? 8 : 8;
    for (var i = 0; i <= passos * 2; i++) {
      var t = i / (passos * 2);
      var a = a0 + (a1 - a0) * t;
      var major = (i % 2 === 0);
      var r1 = R, r2 = R - (major ? 18 : 10);
      g.strokeStyle = major ? cor : '#6a6a6a';
      g.lineWidth = major ? 4 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      g.stroke();
      if (major) {
        var val = Math.round((tipo === 'rpm' ? maxRpm : maxKmh) * t);
        var txt = tipo === 'rpm' ? String(val / 1000) : String(val);
        g.fillStyle = cor;
        g.font = '700 22px "JetBrains Mono", monospace';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, cx + Math.cos(a) * (R - 38), cy + Math.sin(a) * (R - 38));
      }
    }
    // anel
    g.strokeStyle = '#2a2f34'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, R + 6, 0, 7); g.stroke();
    // rótulo
    g.fillStyle = 'rgba(233,166,62,.55)';
    g.font = '600 14px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.fillText(tipo === 'rpm' ? 'x1000 1/min' : 'km/h', cx, cy + R * 0.55);

    var tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  function disco(tex, raio) {
    var m = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    var g = new THREE.Mesh(new THREE.CircleGeometry(raio, 40), m);
    g.rotation.y = -Math.PI / 2;
    return g;
  }

  // Todas as medidas abaixo sao a partir do OLHO do motorista:
  //   +X = frente (para onde ele olha), +Y = para cima, +Z = direita.
  // Assim o painel cai sempre no campo de visao, qualquer que seja o carro.
  function buildE36() {
    var G = new THREE.Group();
    var matTop = new THREE.MeshStandardMaterial({ color: 0x1d2124, roughness: 0.82, metalness: 0.05 });
    var matLow = new THREE.MeshStandardMaterial({ color: 0x3b4146, roughness: 0.88, metalness: 0.03 });
    var matLeather = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.72, metalness: 0.06 });
    var matChrome = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: 0.30, metalness: 0.90 });
    var matAmber = new THREE.MeshBasicMaterial({ color: 0xe88a2a });
    var matDark = new THREE.MeshBasicMaterial({ color: 0x08090b });

    // ---- painel (faixa preta em cima, cinza embaixo), 62 cm a frente do olho
    var topo = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 1.30), matTop);
    topo.position.set(0.80, -0.30, 0);
    G.add(topo);
    var baixo = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.20, 1.28), matLow);
    baixo.position.set(0.80, -0.44, 0);
    G.add(baixo);
    // aba/capa sobre o cluster (o "telhado" do painel do E36)
    var capa = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.04, 0.46), matTop);
    capa.position.set(0.68, -0.22, -0.30);
    G.add(capa);

    // ---- cluster: 2 grandes (km/h e rpm) + 2 pequenos, luz ambar
    var texKmh = faceCluster('kmh', 0, 260, '#e88a2a');
    var texRpm = faceCluster('rpm', 7000, 0, '#e88a2a');
    var texSmall = faceCluster('rpm', 100, 0, '#c9772a');
    function painel(x, y, z, tex, r) {
      var d = disco(tex, r);
      d.position.set(x, y, z);
      d.rotation.set(0, -Math.PI / 2, 0);   // virado para o motorista (-X)
      G.add(d);
      return d;
    }
    painel(0.66, -0.245, -0.375, texKmh, 0.072);
    painel(0.66, -0.245, -0.225, texRpm, 0.068);
    painel(0.66, -0.325, -0.325, texSmall, 0.036);
    painel(0.66, -0.325, -0.275, texSmall, 0.036);

    // ---- volante 4 raios, cubo redondo com emblema
    var vol = new THREE.Group();
    vol.add(new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 12, 44), matLeather));
    [[0, 0.088], [0, -0.088], [0.088, 0], [-0.088, 0]].forEach(function (o, i) {
      var raio = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.155, 0.026), matLeather);
      if (i < 2) { raio.rotation.z = 0; raio.position.set(0, o[1], 0); }
      else { raio.rotation.z = Math.PI / 2; raio.position.set(o[0], 0, 0); }
      vol.add(raio);
    });
    var cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.05, 20), matLeather);
    cubo.rotation.z = Math.PI / 2;
    vol.add(cubo);
    var emb = new THREE.Mesh(new THREE.CircleGeometry(0.028, 20), new THREE.MeshBasicMaterial({ color: 0x1b3c8f }));
    emb.position.set(-0.027, 0, 0); emb.rotation.y = -Math.PI / 2;
    vol.add(emb);
    var c1 = new THREE.Mesh(new THREE.PlaneGeometry(0.005, 0.028), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
    c1.position.set(-0.030, 0, 0); c1.rotation.y = -Math.PI / 2; vol.add(c1);
    var c2 = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.005), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
    c2.position.set(-0.030, 0, 0); c2.rotation.y = -Math.PI / 2; vol.add(c2);
    vol.position.set(0.52, -0.26, -0.30);
    G.add(vol);
    G.userData.volante = vol;

    // ---- console central inclinado (radio + climatizacao + saidas de ar)
    var cons = new THREE.Group();
    cons.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.22), matTop));
    var radio = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.17), matDark);
    radio.position.set(-0.09, 0.05, 0); cons.add(radio);
    var disp = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.018), matAmber);
    disp.position.set(-0.101, 0.062, 0); disp.rotation.y = -Math.PI / 2; cons.add(disp);
    [-0.05, 0.05].forEach(function (dz) {
      var kn = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.018, 14), matChrome);
      kn.rotation.z = Math.PI / 2; kn.position.set(-0.098, -0.045, dz);
      cons.add(kn);
    });
    [-0.055, 0.055].forEach(function (dz) {
      var caixa = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.085), matDark);
      caixa.position.set(-0.098, 0.125, dz); cons.add(caixa);
      for (var l = 0; l < 3; l++) {
        var lam = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.080), matChrome);
        lam.position.set(-0.108, 0.138 - l * 0.012, dz); cons.add(lam);
      }
    });
    cons.position.set(0.74, -0.46, 0.10);
    cons.rotation.z = -0.12;
    G.add(cons);

    // ---- tunel, coifa, manopla e freio de mao
    var tunel = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.10, 0.24), matLow);
    tunel.position.set(0.22, -0.62, 0.06);
    G.add(tunel);
    var coifa = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.10, 12), matLeather);
    coifa.position.set(0.36, -0.55, 0.06); G.add(coifa);
    var manopla = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), matLeather);
    manopla.position.set(0.36, -0.49, 0.06); G.add(manopla);
    var freio = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 10), matLeather);
    freio.rotation.z = Math.PI / 2 - 0.30;
    freio.position.set(0.18, -0.56, 0.20); G.add(freio);

    // ---- bancos: encosto e abas ao lado/atras do olho
    [-0.20, 0.20].forEach(function (dz) {
      var encosto = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.36), matLeather);
      encosto.position.set(-0.26, -0.34, dz);
      encosto.rotation.z = -0.14;
      G.add(encosto);
      [-1, 1].forEach(function (s2) {
        var aba = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.30, 0.05), matLeather);
        aba.position.set(-0.24, -0.38, dz + s2 * 0.16);
        aba.rotation.z = -0.14;
        G.add(aba);
      });
    });

    G.userData.nome = 'BMW E36';
    return G;
  }

  window.INTERIORES = { bmw: buildE36 };
  window.buildInterior = function (car) {
    var f = car && window.INTERIORES[car.id];
    return f ? f() : null;
  };
})();
