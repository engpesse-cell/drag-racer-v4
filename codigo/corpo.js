/* corpo.js — gera carroceria + interior para os carros que não têm modelo
   importado. Tudo paramétrico: perfil lateral extrudado (com bevel), vidro,
   faróis, lanternas, rodas, e um interior de verdade (painel, volante, banco,
   console) visível pelo vidro.

   Por que assim: modelar 13 carros à mão não sai, mas um gerador por tipo de
   carroceria dá silhueta correta, proporção medida e interior consistente — e
   o mesmo gerador serve de cockpit para os carros que já têm malha.        */

(function () {
  'use strict';

  // perfil lateral (x = frente/trás em metros a partir do centro, y = altura)
  // cada tipo desenha o contorno de baixo para cima, sentido horário
  var PERFIS = {
    hatch: [
      [-1.95, 0.22], [-2.02, 0.42], [-2.00, 0.62], [-1.86, 0.78], [-1.30, 0.86],
      [-0.62, 0.88], [-0.30, 1.30], [0.62, 1.36], [1.05, 1.12], [1.32, 0.98],
      [1.72, 0.92], [1.92, 0.74], [1.98, 0.50], [1.94, 0.26], [1.60, 0.18],
      [-1.60, 0.18]
    ],
    sedan: [
      [-2.30, 0.24], [-2.38, 0.46], [-2.34, 0.66], [-2.16, 0.80], [-1.55, 0.86],
      [-0.72, 0.90], [-0.18, 1.30], [0.55, 1.32], [1.02, 0.98], [1.62, 0.90],
      [2.12, 0.84], [2.34, 0.66], [2.38, 0.44], [2.32, 0.26], [1.90, 0.18],
      [-1.90, 0.18]
    ],
    coupe: [
      [-2.20, 0.22], [-2.30, 0.44], [-2.24, 0.64], [-2.00, 0.76], [-1.30, 0.82],
      [-0.55, 0.86], [-0.10, 1.20], [0.70, 1.22], [1.16, 0.90], [1.80, 0.80],
      [2.18, 0.72], [2.30, 0.52], [2.26, 0.30], [2.16, 0.20], [1.80, 0.16],
      [-1.80, 0.16]
    ],
    pickup: [
      [-2.60, 0.28], [-2.66, 0.52], [-2.60, 0.78], [-2.20, 0.90], [-0.60, 0.94],
      [-0.08, 1.36], [0.72, 1.38], [1.18, 1.02], [1.60, 0.94], [2.30, 0.92],
      [2.62, 0.74], [2.66, 0.46], [2.56, 0.26], [2.10, 0.18], [-2.10, 0.18]
    ],
    bike: [
      [-0.95, 0.24], [-1.00, 0.42], [-0.86, 0.56], [-0.50, 0.62], [-0.24, 0.80],
      [0.10, 0.82], [0.40, 0.66], [0.78, 0.58], [0.96, 0.44], [0.98, 0.26],
      [0.80, 0.20], [-0.80, 0.20]
    ],
    quad: [
      [-1.10, 0.30], [-1.16, 0.52], [-1.06, 0.68], [-0.55, 0.74], [-0.30, 0.96],
      [0.30, 0.98], [0.60, 0.78], [1.02, 0.70], [1.16, 0.50], [1.10, 0.30],
      [0.86, 0.24], [-0.86, 0.24]
    ],
    plane: [
      [-3.40, 0.30], [-3.50, 0.62], [-3.40, 0.92], [-2.60, 1.06], [-1.20, 1.12],
      [-0.10, 1.16], [0.40, 1.06], [1.10, 0.94], [1.90, 0.86], [2.30, 0.70],
      [2.36, 0.44], [2.24, 0.28], [1.80, 0.22], [-2.60, 0.22]
    ]
  };

  // tipo de carroceria por carro do catálogo
  var TIPO = {
    civic: 'hatch', vr6: 'hatch', kohler: 'quad', trx: 'quad', opala: 'sedan',
    shovel: 'bike', busa: 'bike', c10: 'pickup', radial5: 'plane', radial9: 'plane',
    lfa: 'coupe', f1: 'coupe', merlin: 'plane'
  };

  // proporções medidas (m): comprimento, largura, altura do teto
  var MEDIDAS = {
    hatch: { L: 4.05, W: 1.72, telhado: 1.42 },
    sedan: { L: 4.70, W: 1.80, telhado: 1.40 },
    coupe: { L: 4.55, W: 1.92, telhado: 1.20 },
    pickup: { L: 5.30, W: 2.00, telhado: 1.42 },
    bike: { L: 2.10, W: 0.72, telhado: 1.10 },
    quad: { L: 2.20, W: 1.16, telhado: 1.05 },
    plane: { L: 9.80, W: 1.24, telhado: 1.30 }
  };

  function perfilGeom(tipo, largura) {
    var pts = PERFIS[tipo] || PERFIS.sedan;
    var shape = new THREE.Shape();
    pts.forEach(function (p, i) {
      if (i === 0) shape.moveTo(p[0], p[1]); else shape.lineTo(p[0], p[1]);
    });
    shape.closePath();
    var g = new THREE.ExtrudeGeometry(shape, {
      depth: largura, bevelEnabled: true, bevelThickness: 0.055,
      bevelSize: 0.055, bevelSegments: 2, curveSegments: 1
    });
    // extruda em Z: centraliza na largura e leva o nariz para +X
    g.translate(0, 0, -largura / 2);
    return g;
  }

  // vidro: uma faixa mais estreita, na altura da cabine
  function vidroGeom(tipo, largura) {
    var pts = PERFIS[tipo] || PERFIS.sedan;
    var shape = new THREE.Shape();
    var minY = 0.9, dentro = pts.filter(function (p) { return p[1] >= minY; });
    if (dentro.length < 3) return null;
    dentro.forEach(function (p, i) {
      if (i === 0) shape.moveTo(p[0], p[1]); else shape.lineTo(p[0], p[1]);
    });
    shape.closePath();
    var g = new THREE.ExtrudeGeometry(shape, {
      depth: largura * 0.965, bevelEnabled: false
    });
    g.translate(0, 0, -largura * 0.965 / 2);
    return g;
  }

  function matPaint(cor) {
    return new THREE.MeshPhysicalMaterial({
      color: cor, metalness: 0.55, roughness: 0.28, clearcoat: 1.0,
      clearcoatRoughness: 0.08, envMapIntensity: 1.0
    });
  }

  function roda(r, w, matPneu, matAro) {
    var g = new THREE.Group();
    var pneu = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22, 1), matPneu);
    pneu.rotation.x = Math.PI / 2;
    g.add(pneu);
    for (var i = 0; i < 5; i++) {
      var raio = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, r * 0.9, r * 0.12), matAro);
      raio.rotation.z = (i / 5) * Math.PI;
      g.add(raio);
    }
    var cubo = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.30, r * 0.30, w * 1.04, 14), matAro);
    cubo.rotation.x = Math.PI / 2;
    g.add(cubo);
    return g;
  }

  function interior(G, tipo, med, matCouro, matPlastico, matAro) {
    var eixoX = 0.15;             // posição do painel
    var altura = med.telhado * 0.62;
    // painel
    var dash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, med.W * 0.78), matPlastico);
    dash.position.set(eixoX + 0.55, altura, 0);
    G.add(dash);
    // cluster (duas rodelas)
    [-0.16, 0.16].forEach(function (dz) {
      var aro = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 18), matAro);
      aro.position.set(eixoX + 0.40, altura + 0.10, dz);
      aro.rotation.y = Math.PI / 2;
      G.add(aro);
      var face = new THREE.Mesh(new THREE.CircleGeometry(0.070, 20),
        new THREE.MeshBasicMaterial({ color: 0x0a0d10 }));
      face.position.set(eixoX + 0.405, altura + 0.10, dz);
      face.rotation.y = -Math.PI / 2;
      G.add(face);
    });
    // volante
    var vol = new THREE.Group();
    vol.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.021, 10, 26), matCouro));
    for (var s = 0; s < 3; s++) {
      var braco = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.026), matAro);
      braco.rotation.x = (s / 3) * Math.PI * 2;
      braco.position.set(0, Math.cos((s / 3) * Math.PI * 2) * 0.075, Math.sin((s / 3) * Math.PI * 2) * 0.075);
      vol.add(braco);
    }
    var cuboV = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12), matCouro);
    cuboV.rotation.z = Math.PI / 2;
    vol.add(cuboV);
    vol.position.set(eixoX + 0.16, altura + 0.02, -med.W * 0.20);
    vol.rotation.y = Math.PI / 2;
    vol.rotation.z = 0.18;
    G.add(vol);
    G.userData.volante = vol;

    // console central
    var cons = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.20, 0.20), matPlastico);
    cons.position.set(eixoX + 0.10, altura - 0.16, 0);
    G.add(cons);
    // manopla
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), matAro);
    knob.position.set(eixoX - 0.02, altura - 0.02, 0);
    G.add(knob);

    // bancos
    [[-med.W * 0.20], [med.W * 0.20]].forEach(function (dz, i) {
      var assento = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.42), matCouro);
      assento.position.set(eixoX - 0.32, altura - 0.30, dz[0]);
      G.add(assento);
      var encosto = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.40), matCouro);
      encosto.position.set(eixoX - 0.58, altura - 0.04, dz[0]);
      encosto.rotation.z = -0.16;
      G.add(encosto);
      var apoio = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.10), matCouro);
      apoio.position.set(eixoX - 0.52, altura + 0.22, dz[0]);
      G.add(apoio);
    });
  }

  window.buildBody = function (car) {
    var tipo = TIPO[car.id] || 'sedan';
    var med = MEDIDAS[tipo] || MEDIDAS.sedan;
    var cor = (car.paint != null) ? car.paint : 0x3a4249;

    var G = new THREE.Group();
    var matP = matPaint(cor);
    var matVidro = new THREE.MeshPhysicalMaterial({
      color: 0x0b1218, metalness: 0.0, roughness: 0.14, transparent: true,
      opacity: 0.72, clearcoat: 0.4, envMapIntensity: 0.6
    });
    var matPneu = new THREE.MeshStandardMaterial({ color: 0x0e1013, roughness: 0.92, metalness: 0.05 });
    var matAro = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.95, roughness: 0.28 });
    var matCouro = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.78, metalness: 0.05 });
    var matPlast = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85, metalness: 0.1 });
    var matFarol = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, emissive: 0x9fb6cc,
      emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.2 });
    var matLanterna = new THREE.MeshStandardMaterial({ color: 0x8a1408, emissive: 0x5a0a04,
      emissiveIntensity: 0.5, metalness: 0.4, roughness: 0.3 });

    // carroceria
    var corpo = new THREE.Mesh(perfilGeom(tipo, med.W), matP);
    corpo.castShadow = true; corpo.receiveShadow = true;
    G.add(corpo);

    // vidro (só carros fechados)
    if (tipo !== 'bike' && tipo !== 'quad') {
      var vg = vidroGeom(tipo, med.W);
      if (vg) {
        var vid = new THREE.Mesh(vg, matVidro);
        vid.scale.set(0.985, 0.985, 1);
        G.add(vid);
      }
    }

    // faróis / lanternas / grade
    var frente = (PERFIS[tipo] || PERFIS.sedan)[10][0];
    var tras = (PERFIS[tipo] || PERFIS.sedan)[0][0];
    [-0.62, 0.62].forEach(function (dz) {
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, med.W * 0.26), matFarol);
      f.position.set(frente - 0.06, 0.68, dz * med.W * 0.5);
      G.add(f);
      var l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, med.W * 0.24), matLanterna);
      l.position.set(tras + 0.05, 0.70, dz * med.W * 0.5);
      G.add(l);
    });
    var grade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, med.W * 0.42), matPlast);
    grade.position.set(frente - 0.03, 0.50, 0);
    G.add(grade);

    // retrovisores
    [-1, 1].forEach(function (s2) {
      var mr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.16), matP);
      mr.position.set(0.15, 0.95, s2 * (med.W * 0.5 + 0.06));
      G.add(mr);
    });

    // rodas (eixo conforme o tipo)
    var R = tipo === 'plane' ? 0.30 : (tipo === 'bike' ? 0.31 : 0.32);
    var eixoF = (PERFIS[tipo] || PERFIS.sedan)[9][0] * 0.72;
    var eixoTr = (PERFIS[tipo] || PERFIS.sedan)[1][0] * 0.72;
    var rodas = [];
    [[eixoF, 1], [eixoF, -1], [eixoTr, 1], [eixoTr, -1]].forEach(function (par) {
      var w = roda(R, tipo === 'bike' ? 0.14 : 0.22, matPneu, matAro);
      w.position.set(par[0], R, par[1] * (med.W * 0.5 - 0.02));
      if (tipo === 'bike' || tipo === 'quad') w.position.y = R;
      G.add(w);
      rodas.push(w);
    });
    G.userData.rodas = rodas;

    // interior
    if (tipo !== 'plane' || true) {
      interior(G, tipo, med, matCouro, matPlast, matAro);
    }

    G.userData.tipo = tipo;
    G.userData.medidas = med;
    return G;
  };

  window.BODY_TIPOS = TIPO;
})();
