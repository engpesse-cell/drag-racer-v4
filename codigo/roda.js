/* roda.js — roda PARAMÉTRICA (matriz).
   Uma base só: raio, largura, número de raios, côncavo (dish) e acabamento.
   Barril torneado (Lathe), raio extrusionado com chanfro, cubo, 5 parafusos,
   disco de freio e pneu com banda desenhada.

   Proporções de ficha: aro = 67% do diâmetro do pneu; lateral ≈ 31% do raio;
   largura do aro ≈ largura do pneu − 20 mm. Eixo da roda = X (face em YZ). */
(function (global) {
  'use strict';

  function mergeGeos(lista) {
    lista = lista.map(function (g) { return g.index ? g.toNonIndexed() : g; });
    var total = 0, temNor = true, temUv = true;
    lista.forEach(function (g) {
      total += g.attributes.position.count;
      if (!g.attributes.normal) temNor = false;
      if (!g.attributes.uv) temUv = false;
    });
    var pos = new Float32Array(total * 3);
    var nor = temNor ? new Float32Array(total * 3) : null;
    var uv = temUv ? new Float32Array(total * 2) : null;
    var oP = 0, oU = 0;
    lista.forEach(function (g) {
      var p = g.attributes.position, i;
      for (i = 0; i < p.count; i++) {
        pos[(oP + i) * 3] = p.getX(i); pos[(oP + i) * 3 + 1] = p.getY(i); pos[(oP + i) * 3 + 2] = p.getZ(i);
      }
      if (nor) { var n = g.attributes.normal; for (i = 0; i < n.count; i++) { nor[(oP + i) * 3] = n.getX(i); nor[(oP + i) * 3 + 1] = n.getY(i); nor[(oP + i) * 3 + 2] = n.getZ(i); } }
      if (uv) { var u = g.attributes.uv; for (i = 0; i < u.count; i++) { uv[(oU + i) * 2] = u.getX(i); uv[(oU + i) * 2 + 1] = u.getY(i); } }
      oP += p.count; if (uv) oU += g.attributes.uv.count;
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (nor) out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  }

  var _texBanda = null;
  function texBanda() {
    if (_texBanda) return _texBanda;
    var c = document.createElement('canvas'); c.width = 256; c.height = 64;
    var g = c.getContext('2d');
    g.fillStyle = '#15161a'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#0b0c0f';
    for (var x = 0; x < 256; x += 16) { g.fillRect(x, 6, 7, 52); g.fillRect(x + 9, 0, 2, 64); }
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 28, 256, 2);
    _texBanda = new THREE.CanvasTexture(c);
    _texBanda.wrapS = THREE.RepeatWrapping; _texBanda.wrapT = THREE.RepeatWrapping;
    _texBanda.repeat.set(7, 1);
    return _texBanda;
  }

  var _env = null;
  function envMetal() {
    if (_env) return _env;
    var c = document.createElement('canvas'); c.width = 128; c.height = 64;
    var g = c.getContext('2d');
    var lg = g.createLinearGradient(0, 0, 0, 64);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.40, '#cfe0f2');
    lg.addColorStop(0.52, '#8f9aa6'); lg.addColorStop(0.72, '#463d35');
    lg.addColorStop(1, '#141517');
    g.fillStyle = lg; g.fillRect(0, 0, 128, 64);
    var rg = g.createRadialGradient(98, 12, 1, 98, 12, 24);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(98, 12, 24, 0, 6.283); g.fill();
    _env = new THREE.CanvasTexture(c);
    _env.mapping = THREE.EquirectangularReflectionMapping;
    return _env;
  }

  function materiais(acabamento) {
    var cor = { cromado: 0xbcc4cb, prata: 0xa7aeb5, preto: 0x1a1c1f, grafite: 0x4a4f55, ouro: 0x9a7b3f }[acabamento || 'prata'] || 0xa7aeb5;
    return {
      pneu: new THREE.MeshPhongMaterial({ color: 0x101114, shininess: 8, specular: 0x1c1e21, map: texBanda() }),
      aro: new THREE.MeshPhongMaterial({ color: cor, shininess: 150, specular: 0xffffff, envMap: envMetal(), reflectivity: 0.8, combine: THREE.MultiplyOperation }),
      detalhe: new THREE.MeshPhongMaterial({ color: 0x7d8288, shininess: 80, specular: 0xcfd4d8 }),
      disco: new THREE.MeshPhongMaterial({ color: 0x3d4145, shininess: 30, specular: 0x6a7076 })
    };
  }

  function geoTire(r, larg) {
    var meia = larg / 2, rAro = r * 0.67;
    var pts = [
      new THREE.Vector2(rAro * 0.97, -meia * 0.60),
      new THREE.Vector2(rAro + (r - rAro) * 0.18, -meia * 0.93),
      new THREE.Vector2(r - (r - rAro) * 0.12, -meia * 0.99),
      new THREE.Vector2(r, -meia * 0.80),
      new THREE.Vector2(r, meia * 0.80),
      new THREE.Vector2(r - (r - rAro) * 0.12, meia * 0.99),
      new THREE.Vector2(rAro + (r - rAro) * 0.18, meia * 0.93),
      new THREE.Vector2(rAro * 0.97, meia * 0.60)
    ];
    var g = new THREE.LatheGeometry(pts, 40);
    g.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    return g;
  }

  function geoBarrel(r, larg) {
    var meia = larg / 2, rAro = r * 0.67;
    var pts = [
      new THREE.Vector2(rAro * 0.99, meia * 0.92),
      new THREE.Vector2(rAro * 1.00, meia * 0.78),
      new THREE.Vector2(rAro * 0.955, meia * 0.64),
      new THREE.Vector2(rAro * 0.955, -meia * 0.55),
      new THREE.Vector2(rAro * 0.99, -meia * 0.74),
      new THREE.Vector2(rAro * 0.99, -meia * 0.88)
    ];
    var g = new THREE.LatheGeometry(pts, 40);
    g.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    return g;
  }

  function geoSpoke(r, larg, n) {
    var rAro = r * 0.67;
    var comp = rAro * 0.99;
    var larguraBase = Math.min(0.075, (2 * Math.PI * rAro) / n * 0.38);
    var f = new THREE.Shape();
    f.moveTo(-larguraBase * 0.34, 0);
    f.lineTo(larguraBase * 0.34, 0);
    f.quadraticCurveTo(larguraBase * 0.46, comp * 0.55, larguraBase * 0.30, comp);
    f.lineTo(-larguraBase * 0.30, comp);
    f.quadraticCurveTo(-larguraBase * 0.46, comp * 0.55, -larguraBase * 0.34, 0);
    var g = new THREE.ExtrudeGeometry(f, {
      depth: larg * 0.19, bevelEnabled: true, bevelThickness: 0.007,
      bevelSize: 0.007, bevelSegments: 2, curveSegments: 8, steps: 1
    });
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    return g;
  }

  function roda(opcoes) {
    var o = Object.assign({ raio: 0.322, largura: 0.265, raios: 5, dish: 0.38, acabamento: 'prata', freio: true }, opcoes || {});
    var mats = materiais(o.acabamento);
    var G = new THREE.Group(); G.name = 'roda';
    G.add(new THREE.Mesh(geoTire(o.raio, o.largura), mats.pneu));

    var rAro = o.raio * 0.67;
    // FACE DO ARO DENTRO DO PNEU: o raio é extrudado (0,19·largura) a partir de offsetFace.
    // Antes offsetFace = 0,5·largura − dish·0,22·largura ficava a 0,42·largura e a face ia até
    // 0,61·largura — 3 cm PARA FORA da meia-largura do pneu (0,5). Era o "pneu fora da roda".
    // Agora: face + profundidade do raio terminam 3% dentro da parede externa do pneu.
    var meia = o.largura / 2;
    var offsetFace = Math.max(0, meia - o.largura * 0.19 - o.largura * 0.005);
    var partes = [geoBarrel(o.raio, o.largura)];
    for (var i = 0; i < o.raios; i++) {
      var sp = geoSpoke(o.raio, o.largura, o.raios);
      sp.applyMatrix4(new THREE.Matrix4().makeRotationX((i / o.raios) * Math.PI * 2));
      sp.translate(offsetFace, 0, 0);
      partes.push(sp);
    }
    var cubo = new THREE.CylinderGeometry(rAro * 0.30, rAro * 0.32, o.largura * 0.34, 24);
    cubo.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    cubo.translate(offsetFace + o.largura * 0.05, 0, 0);
    partes.push(cubo);
    var aba = new THREE.TorusGeometry(rAro * 0.985, 0.012, 6, 44);
    aba.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    aba.translate(o.largura * 0.44, 0, 0);
    partes.push(aba);
    G.add(new THREE.Mesh(mergeGeos(partes), mats.aro));

    var det = [];
    for (var k = 0; k < 5; k++) {
      var a2 = (k / 5) * Math.PI * 2 + Math.PI / 5;
      var porca = new THREE.CylinderGeometry(rAro * 0.05, rAro * 0.05, 0.022, 6);
      porca.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      porca.translate(offsetFace + o.largura * 0.10, Math.cos(a2) * rAro * 0.17, Math.sin(a2) * rAro * 0.17);
      det.push(porca);
    }
    G.add(new THREE.Mesh(mergeGeos(det), mats.detalhe));

    if (o.freio) {
      var disco = new THREE.CylinderGeometry(rAro * 0.62, rAro * 0.62, 0.016, 28);
      disco.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      disco.translate(-o.largura * 0.02, 0, 0);
      G.add(new THREE.Mesh(disco, mats.disco));
    }
    G.userData.parametros = o;
    return G;
  }

  global.RODA = {
    roda: roda,
    solitaria: function (r, l, o) { return roda(Object.assign({ raio: r, largura: l }, o || {})); },
    mergeGeos: mergeGeos,
    materiais: materiais,
    geoTire: geoTire,
    geoBarrel: geoBarrel,
    geoSpoke: geoSpoke
  };
  /* ------------------------------------------------------------------ MATRIZ
     Dissecação do conjunto "Forget Light Alloy" (Sketchfab, CC-BY).
     O arquivo tem 4 peças separadas por MATERIAL — é isso que permite parametrizar:

       metal1                        16.533 tri  → aro (raios + barril), cinza escuro
       metal_white                    2.464 tri  → cubo/tampa central
       Car_rubber_wheel.001          30.038 tri  → banda de rodagem (borracha fosca)
       Car_rubber_Glanzwheel.002     15.845 tri  → ombro/lateral do pneu (borracha brilhante)

     A matriz carrega o arquivo UMA vez, separa em dois grupos (pneu e aro), mede cada
     um e permite gerar qualquer roda: diâmetro, largura, aro em polegadas e acabamento.
     Cada parte é escalada pela SUA própria medida — o pneu pelo diâmetro externo, o aro
     pelo diâmetro do aro — então a proporção aro/pneu continua real. */

  function separarPorMaterial(raiz) {
    var grupos = {};
    raiz.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(function (m) {
        var nome = (m && m.name) || 'sem_nome';
        if (!grupos[nome]) grupos[nome] = [];
        grupos[nome].push(o);
      });
    });
    return grupos;
  }

  function clonarComMateriais(lista, troca) {
    var g = new THREE.Group();
    (lista || []).forEach(function (orig) {
      // preserva a matriz LOCAL do arquivo (aro e pneu têm orientações próprias);
      // assar a matriz de mundo quebrava o alinhamento entre as peças
      var m = new THREE.Mesh(orig.geometry, troca((Array.isArray(orig.material) ? orig.material[0] : orig.material)));
      m.matrixAutoUpdate = false;
      m.matrix.copy(orig.matrix);
      g.add(m);
    });
    return g;
  }

  var _matrizCache = {};
  function carregarMatriz(url, aoPronto) {
    if (_matrizCache[url]) { aoPronto(null, _matrizCache[url]); return; }
    var loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      var dl = new THREE.DRACOLoader(); dl.setDecoderPath('/models/draco/'); loader.setDRACOLoader(dl);
    }
    loader.load(url, function (gltf) {
      var raiz = gltf.scene;
      raiz.updateMatrixWorld(true);
      var grupos = separarPorMaterial(raiz);
      var nomes = Object.keys(grupos);
      function acha(padrao) {
        var achado = null;
        nomes.forEach(function (n) { if (!achado && new RegExp(padrao, 'i').test(n)) achado = n; });
        return achado ? grupos[achado] : [];
      }
      var metal = nomes.filter(function (n) { return /metal/i.test(n); });
      var borracha = nomes.filter(function (n) { return /rubber|borracha|tyre|tire/i.test(n); });
      var pecasAro = [], pecasPneu = [];
      metal.forEach(function (n) { pecasAro = pecasAro.concat(grupos[n]); });
      borracha.forEach(function (n) { pecasPneu = pecasPneu.concat(grupos[n]); });

      // medidas reais do arquivo
      // medida por VÉRTICE (a caixa de união inflava o diâmetro -> roda saía pequena)
      function medirRaio(pecas) {
        var raio = 0, meiaLarg = 0, v = new THREE.Vector3();
        pecas.forEach(function (o) {
          if (!o.geometry || !o.geometry.attributes.position) return;
          var pos = o.geometry.attributes.position;
          var passo = Math.max(1, Math.floor(pos.count / 4000));   // amostra até 4 mil pontos
          for (var i = 0; i < pos.count; i += passo) {
            v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
            var rr = Math.sqrt(v.y * v.y + v.z * v.z);
            if (rr > raio) raio = rr;
            if (Math.abs(v.x) > meiaLarg) meiaLarg = Math.abs(v.x);
          }
        });
        return { raio: raio, meiaLargura: meiaLarg };
      }
      var mPneu = medirRaio(pecasPneu), mAro = medirRaio(pecasAro);
      var boxPneu = new THREE.Box3(); pecasPneu.forEach(function (o) { boxPneu.expandByObject(o); });
      var boxAro = new THREE.Box3(); pecasAro.forEach(function (o) { boxAro.expandByObject(o); });
      var centroPneu = new THREE.Vector3(); boxPneu.getCenter(centroPneu);
      var centroAro = new THREE.Vector3(); boxAro.getCenter(centroAro);
      var dimPneu = mPneu.raio * 2, dimAro = mAro.raio * 2;

      var matriz = {
        url: url,
        pecas: { aro: nomes.filter(function (n) { return /metal/i.test(n); }),
                 pneu: nomes.filter(function (n) { return /rubber|borracha|tyre|tire/i.test(n); }) },
        medidas: {
          diametroPneu: dimPneu, diametroAro: dimAro,
          razaoAro: dimAro / dimPneu,
          larguraPneu: mPneu.meiaLargura * 2, raioPneu: mPneu.raio, raioAro: mAro.raio,
          tri: pecasAro.concat(pecasPneu).reduce(function (s, o) {
            return s + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }, 0)
        },
        grupos: grupos,
        pecasAro: pecasAro,
        pecasPneu: pecasPneu,
        centroPneu: centroPneu,
        centroAro: centroAro
      };
      _matrizCache[url] = matriz;
      aoPronto(null, matriz);
    }, undefined, function (erro) { aoPronto(erro, null); });
  }

  /* Gera uma roda a partir da matriz.
     opcoes: { raio (m, do pneu), largura (m), aro (polegadas, opcional),
               acabamento: 'prata'|'cromado'|'preto'|'grafite'|'ouro' } */
  function gerarDaMatriz(matriz, opcoes) {
    var o = Object.assign({ raio: 0.332, largura: 0.295, acabamento: 'prata' }, opcoes || {});
    var G = new THREE.Group(); G.name = 'roda_matriz';
    if (!matriz || !matriz.medidas.raioPneu) return G;

    var corAro = { cromado: 0xbcc4cb, prata: 0xa7aeb5, preto: 0x1a1c1f, grafite: 0x4a4f55, ouro: 0x9a7b3f }[o.acabamento] || 0xa7aeb5;
    var matPneu = new THREE.MeshPhongMaterial({ color: 0x111216, shininess: 14, specular: 0x24262a });
    var matBrilhante = new THREE.MeshPhongMaterial({ color: 0x0d0e11, shininess: 70, specular: 0x45484d });
    var matAro = new THREE.MeshPhongMaterial({
      color: corAro, shininess: 150, specular: 0xffffff,
      envMap: envMetal(), reflectivity: 0.8, combine: THREE.MultiplyOperation
    });

    // IMPORTANTE: as peças vêm do MESMO arquivo, então já estão alinhadas entre si.
    // Preservar a matriz local de cada uma mantém pneu e aro no lugar certo.
    var pneu = clonarComMateriais(matriz.pecasPneu, function (m) {
      return /glanz|brilh|shine/i.test((m && m.name) || '') ? matBrilhante : matPneu;
    });
    var aro = clonarComMateriais(matriz.pecasAro, function () { return matAro; });

    // escala do pneu: raio pedido / raio real do arquivo (medido por vértice)
    var esc = o.raio / matriz.medidas.raioPneu;
    // aro: se pedirem polegadas, ajusta SÓ ele, em volta do próprio centro (o eixo é X)
    if (o.aro && matriz.medidas.raioAro) {
      var raioAlvo = o.aro * 0.0254 / 2;
      var extra = raioAlvo / (matriz.medidas.raioAro * esc);
      aro.scale.multiplyScalar(extra);
    }

    G.add(pneu);
    G.add(aro);
    G.scale.setScalar(esc);
    // CICLO 9: `matriz.medidas.raioPneu` SUPERESTIMA o pneu do arquivo. Medido no render com
    // ?roda=matriz18: raio 0,263 / 0,272 contra 0,322 / 0,332 da ficha (18 % menor, sonda 3D).
    // O aro está certo por construção (`extra = raioAlvo / (raioAro · esc)`), então a correção é
    // SÓ no pneu: mede o pneu JÁ montado e reescala para o raio pedido (autocorretivo — não
    // depende de a medida do arquivo estar certa).
    G.updateMatrixWorld(true);
    var bbT = new THREE.Box3().setFromObject(pneu);
    var realT = Math.max(bbT.max.y - bbT.min.y, bbT.max.z - bbT.min.z) / 2;
    if (isFinite(realT) && realT > 1e-4) {
      var corr = o.raio / realT;
      if (Math.abs(corr - 1) > 0.01) {
        pneu.scale.multiplyScalar(corr);
        G.userData.corrPneu = +corr.toFixed(4);
        console.log('[roda] pneu da matriz medido ' + realT.toFixed(3) + ' m -> corrigido x' + corr.toFixed(3) +
                    ' (alvo ' + o.raio.toFixed(3) + ')');
      }
    }
    G.userData.parametros = o;
    return G;
  }

  global.RODA.carregarMatriz = carregarMatriz;
  global.RODA.gerarDaMatriz = gerarDaMatriz;

})(window);
