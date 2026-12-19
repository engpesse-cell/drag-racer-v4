/* real.js — pista da Rota 66 sobre a base GEOGRÁFICA REAL.
   Traçado: OSM (5 m). Relevo: DEM USGS 3DEP. Tudo o que está em cima é enriquecimento
   ancorado na base: cada objeto lê a cota do DEM no seu ponto (pé no chão) e o km da rota. */
(function (global) {
  'use strict';

  var AMB = global.AMB = global.AMB || {};

  // ---------------------------------------------------------------- utilidades
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }
  function rand(seed) {                       // LCG determinístico: mesma cena sempre
    var s = seed || 1;
    return function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  }
  function suave(t) { return t * t * (3 - 2 * t); }
  function smoothstep(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  // valor pseudoaleatório determinístico em célula inteira (hash), para o ruído do terreno
  function hash2(i, j) {
    var n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function vnoise(x, z) {
    var i = Math.floor(x), j = Math.floor(z), fx = suave(x - i), fy = suave(z - j);
    var a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
  }

  // ---------------------------------------------------------------- estado
  var meta = null, DEM = null;
  var XW = 0, ZN = 0;                         // extensão do recorte em metros
  var pts = [];                               // traçado: {x,z,y,km,c}
  var totalKm = 0;

  function lerDEM(x, z) {                     // bilinear no raster int16
    if (!DEM) return 0;
    var fi = (x / XW + 0.5) * (meta.W - 1);
    var fj = (0.5 - z / ZN) * (meta.H - 1);
    var i0 = Math.max(0, Math.min(meta.W - 2, Math.floor(fi)));
    var j0 = Math.max(0, Math.min(meta.H - 2, Math.floor(fj)));
    var tx = Math.min(1, Math.max(0, fi - i0)), ty = Math.min(1, Math.max(0, fj - j0));
    var o = meta.offset_m, e = meta.escala;
    var a = DEM[j0 * meta.W + i0] / e + o, b = DEM[j0 * meta.W + i0 + 1] / e + o;
    var c = DEM[(j0 + 1) * meta.W + i0] / e + o, d = DEM[(j0 + 1) * meta.W + i0 + 1] / e + o;
    return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty;
  }

  // ponto do traçado em função do km (interpolado)
  function pontoEm(km) {
    km = Math.max(0, Math.min(totalKm, km));
    var lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (pts[mid].km <= km) lo = mid; else hi = mid; }
    var a = pts[lo], b = pts[hi], f = (km - a.km) / ((b.km - a.km) || 1);
    return {
      x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f,
      dx: (b.x - a.x), dz: (b.z - a.z), c: a.c
    };
  }

  // ---------------------------------------------------------------- texturas
  function texAsfalto() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#2c2e31'; g.fillRect(0, 0, w, h);
      var r = rand(11);
      for (var i = 0; i < 5200; i++) {           // grão do agregado
        var x = r() * w, y = r() * h, v = 40 + r() * 46;
        g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',' + (0.20 + r() * 0.5) + ')';
        g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
      }
      // trilhas de pneu mais escuras (o miolo da faixa é mais claro)
      var lg = g.createLinearGradient(0, 0, w, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0.22)'); lg.addColorStop(0.18, 'rgba(0,0,0,0)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.05)'); lg.addColorStop(0.82, 'rgba(0,0,0,0)');
      lg.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      for (var k = 0; k < 26; k++) {             // trincas finas
        g.strokeStyle = 'rgba(16,17,19,0.55)'; g.lineWidth = 0.7 + r();
        g.beginPath(); var px = r() * w, py = r() * h; g.moveTo(px, py);
        for (var s = 0; s < 5; s++) { px += (r() - 0.5) * 60; py += 18 + r() * 30; g.lineTo(px, py); }
        g.stroke();
      }
    });
  }
  function texTerra() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#a07f55'; g.fillRect(0, 0, w, h);
      var r = rand(23);
      for (var i = 0; i < 14000; i++) {          // areia de granulometria variada
        var v = r();
        g.fillStyle = 'rgba(' + (120 + v * 90 | 0) + ',' + (96 + v * 70 | 0) + ',' + (60 + v * 52 | 0) + ',0.55)';
        g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4);
      }
      for (var k = 0; k < 300; k++) {            // pedrisco e cascalho
        var gx = r() * w, gy = r() * h, gr = 0.8 + r() * 3.2;
        g.fillStyle = 'rgba(' + (86 + r() * 40 | 0) + ',' + (70 + r() * 34 | 0) + ',' + (52 + r() * 26 | 0) + ',0.85)';
        g.beginPath(); g.arc(gx, gy, gr, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(255,246,226,0.16)';   // brilho de quartzo na borda
        g.beginPath(); g.arc(gx - gr * 0.3, gy - gr * 0.3, gr * 0.5, 0, 6.283); g.fill();
      }
      // LAVAGENS SECAS (as linhas claras que cortam o deserto) e crosta de sal
      var r2 = rand(91);
      for (var L = 0; L < 14; L++) {
        var y0 = r2() * h;
        g.strokeStyle = 'rgba(210,190,158,' + (0.10 + r2() * 0.16).toFixed(2) + ')';
        g.lineWidth = 2 + r2() * 9;
        g.beginPath(); g.moveTo(-10, y0);
        for (var sx2 = 0; sx2 < w + 20; sx2 += 40) g.lineTo(sx2, y0 + Math.sin(sx2 * 0.02 + L) * 12 + (r2() - 0.5) * 8);
        g.stroke();
      }
      for (var C = 0; C < 26; C++) {              // crosta clara
        var cx2 = r2() * w, cy2 = r2() * h, cr = 10 + r2() * 40;
        var rg3 = g.createRadialGradient(cx2, cy2, 1, cx2, cy2, cr);
        rg3.addColorStop(0, 'rgba(224,208,180,0.30)'); rg3.addColorStop(1, 'rgba(224,208,180,0)');
        g.fillStyle = rg3; g.beginPath(); g.arc(cx2, cy2, cr, 0, 6.283); g.fill();
      }
      for (var m2 = 0; m2 < 90; m2++) {           // manchas de arbusto seco
        var mx2 = r() * w, my2 = r() * h, mr = 6 + r() * 22;
        var rg2 = g.createRadialGradient(mx2, my2, 1, mx2, my2, mr);
        rg2.addColorStop(0, 'rgba(78,74,44,0.36)'); rg2.addColorStop(1, 'rgba(78,74,44,0)');
        g.fillStyle = rg2; g.beginPath(); g.arc(mx2, my2, mr, 0, 6.283); g.fill();
      }
    });
  }
  function texCeu() {
    return canvasTex(1024, 512, function (g, w, h) {
      var lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0.00, '#2f6ea8');
      lg.addColorStop(0.34, '#79a8cc');
      lg.addColorStop(0.55, '#b7ccd9');
      lg.addColorStop(0.70, '#dcd3c0');
      lg.addColorStop(1.00, '#e8dcc4');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      var r = rand(5);
      for (var i = 0; i < 46; i++) {             // cirros altos
        var cx = r() * w, cy = 40 + r() * h * 0.30, rw = 60 + r() * 190, rh = 8 + r() * 16;
        var rg = g.createRadialGradient(cx, cy, 1, cx, cy, rw);
        rg.addColorStop(0, 'rgba(255,255,255,' + (0.22 + r() * 0.30) + ')');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 6.283); g.fill();
      }
    });
  }
  function texPlaca(texto, sub, corFundo) {
    return canvasTex(512, 256, function (g, w, h) {
      g.fillStyle = corFundo || '#12381f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f2ead4'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#f6f1e2'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 74px Georgia,serif'; g.fillText(texto, w / 2, sub ? h / 2 - 26 : h / 2);
      if (sub) { g.font = '30px Georgia,serif'; g.fillText(sub, w / 2, h / 2 + 52); }
    });
  }
  function texEscudo() {                        // escudo US 66
    return canvasTex(256, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#f4f1e6';
      g.beginPath();
      g.moveTo(40, 40); g.quadraticCurveTo(w / 2, 6, w - 40, 40);
      g.lineTo(w - 52, h - 60); g.quadraticCurveTo(w / 2, h - 8, 52, h - 60);
      g.closePath(); g.fill();
      g.strokeStyle = '#1b1b1b'; g.lineWidth = 10; g.stroke();
      g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 44px Arial'; g.fillText('ROUTE', w / 2, 96);
      g.font = 'bold 86px Arial'; g.fillText('66', w / 2, 160);
    });
  }
  function texMato() {
    return canvasTex(128, 128, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      var r = rand(31);
      for (var i = 0; i < 90; i++) {
        g.strokeStyle = 'rgba(' + (86 + r() * 40 | 0) + ',' + (96 + r() * 34 | 0) + ',' + (52 + r() * 26 | 0) + ',0.95)';
        g.lineWidth = 1 + r() * 2;
        var x = 20 + r() * (w - 40), y = h - 6;
        g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo(x + (r() - 0.5) * 30, y - 40 - r() * 40, x + (r() - 0.5) * 50, y - 60 - r() * 56);
        g.stroke();
      }
    });
  }
  function texSombra() {
    return canvasTex(128, 128, function (g, w, h) {
      var rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(0,0,0,0.55)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.22)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
  }

  // ---------------------------------------------------------------- campo de estrada
  // grade grosseira (20 m) com a cota da pista e a distância até ela: serve para o terreno
  // "abrir" o corredor da estrada em vez de furar o asfalto.
  var MALHA = null;                            // grade do terreno desenhado {nx,nz,pos}
  // altura da SUPERFÍCIE DESENHADA (a mesma que o olho vê). Amostrar o DEM exato fazia o
  // cacto flutuar, porque a malha é mais grossa que o raster.
  function alturaMalha(x, z) {
    if (!MALHA) return alturaSolo(x, z);
    const fi = (x / XW + 0.5) * (MALHA.nx - 1), fj = (0.5 - z / ZN) * (MALHA.nz - 1);
    const i0 = Math.max(0, Math.min(MALHA.nx - 2, Math.floor(fi)));
    const j0 = Math.max(0, Math.min(MALHA.nz - 2, Math.floor(fj)));
    const tx = Math.max(0, Math.min(1, fi - i0)), ty = Math.max(0, Math.min(1, fj - j0));
    const p = MALHA.pos, W = MALHA.nx;
    const h = (i, j) => p[((j0 + j) * W + (i0 + i)) * 3 + 1];
    return h(0, 0) * (1 - tx) * (1 - ty) + h(1, 0) * tx * (1 - ty) +
           h(0, 1) * (1 - tx) * ty + h(1, 1) * tx * ty;
  }

  var COR = null, CORN = 20, CORNX = 0, CORNZ = 0;
  function montaCorredor() {
    CORNX = Math.ceil(XW / CORN) + 1; CORNZ = Math.ceil(ZN / CORN) + 1;
    COR = { d: new Float32Array(CORNX * CORNZ), y: new Float32Array(CORNX * CORNZ) };
    COR.d.fill(9999);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var ci = Math.round((p.x / XW + 0.5) * (CORNX - 1));
      var cj = Math.round((0.5 - p.z / ZN) * (CORNZ - 1));
      for (var dj = -2; dj <= 2; dj++) for (var di = -2; di <= 2; di++) {
        var ii = ci + di, jj = cj + dj;
        if (ii < 0 || jj < 0 || ii >= CORNX || jj >= CORNZ) continue;
        var cx = (ii / (CORNX - 1) - 0.5) * XW, cz = (0.5 - jj / (CORNZ - 1)) * ZN;
        var dd = Math.hypot(cx - p.x, cz - p.z), k = jj * CORNX + ii;
        if (dd < COR.d[k]) { COR.d[k] = dd; COR.y[k] = p.y; }
      }
    }
  }
  function corredor(x, z) {                    // {d, y} bilinear
    var fi = (x / XW + 0.5) * (CORNX - 1), fj = (0.5 - z / ZN) * (CORNZ - 1);
    var i0 = Math.max(0, Math.min(CORNX - 2, Math.floor(fi))), j0 = Math.max(0, Math.min(CORNZ - 2, Math.floor(fj)));
    var tx = fi - i0, ty = fj - j0;
    function g(i, j) { return j0 + j < CORNZ && i0 + i < CORNX ? (j0 + j) * CORNX + (i0 + i) : 0; }
    var d = COR.d[g(0, 0)] * (1 - tx) * (1 - ty) + COR.d[g(1, 0)] * tx * (1 - ty) +
            COR.d[g(0, 1)] * (1 - tx) * ty + COR.d[g(1, 1)] * tx * ty;
    var y = COR.y[g(0, 0)] * (1 - tx) * (1 - ty) + COR.y[g(1, 0)] * tx * (1 - ty) +
            COR.y[g(0, 1)] * (1 - tx) * ty + COR.y[g(1, 1)] * tx * ty;
    return { d: d, y: y };
  }

  function alturaSolo(x, z) {                  // terreno com o corredor da estrada aberto
    var e = lerDEM(x, z);
    var c = corredor(x, z);
    if (c.d < 18 && c.y > 0) {
      var f = suave(Math.max(0, Math.min(1, (18 - c.d) / 13)));
      e = e * (1 - f) + (c.y - 0.15) * f;
    }
    return e;
  }

  // ---------------------------------------------------------------- cena
  AMB.rotaReal = function (container, opcoes) {
    opcoes = opcoes || {};
    var R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
    R.setSize(container.clientWidth, container.clientHeight, false);
    R.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(R.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(58, container.clientWidth / container.clientHeight, 0.25, 9000);
    scene.fog = new THREE.Fog(0xd9cfb4, 620, 4300);

    var tceu = texCeu(); tceu.wrapS = THREE.RepeatWrapping;
    var ceu = new THREE.Mesh(new THREE.SphereGeometry(5200, 20, 14),
      new THREE.MeshBasicMaterial({ map: tceu, side: THREE.BackSide, fog: false, depthWrite: false }));
    ceu.name = 'ceu';
    var grupoCeu = new THREE.Group(); grupoCeu.add(ceu); scene.add(grupoCeu);

    scene.add(new THREE.HemisphereLight(0xcfe2f5, 0x8a6c46, 0.62));
    var sol = new THREE.DirectionalLight(0xfff0d2, 0.72); sol.position.set(-900, 1200, 520); scene.add(sol);
    var rec = new THREE.DirectionalLight(0xdfe9f5, 0.24); rec.position.set(700, 380, -900); scene.add(rec);

    var info = { calls: 0, tri: 0, km: 0, alt: 0, vel: 0, fps: 0 };
    var obj = {};

    // ------------------------------------------------------------ terreno
    function montaTerreno() {
      var passo = 3;
      var nx = Math.floor((meta.W - 1) / passo) + 1, nz = Math.floor((meta.H - 1) / passo) + 1;
      var pos = new Float32Array(nx * nz * 3), cor = new Float32Array(nx * nz * 3);
      var uv = new Float32Array(nx * nz * 2);
      var idx = (nx - 1) * (nz - 1) * 6; var ind = new Uint32Array(idx);
      var eMin = meta.elev_min, eMax = meta.elev_max;
      for (var j = 0; j < nz; j++) {
        for (var i = 0; i < nx; i++) {
          var gi = Math.min(meta.W - 1, i * passo), gj = Math.min(meta.H - 1, j * passo);
          var x = (gi / (meta.W - 1) - 0.5) * XW, z = (0.5 - gj / (meta.H - 1)) * ZN;
          var e = alturaSolo(x, z);
          var o = (j * nx + i) * 3;
          pos[o] = x; pos[o + 1] = e; pos[o + 2] = z;
          uv[(j * nx + i) * 2] = x / 14; uv[(j * nx + i) * 2 + 1] = z / 14;   // ladrilho de 14 m
          var f = (e - eMin) / Math.max(1, eMax - eMin);
          // hillshade do próprio DEM (luz de noroeste)
          var eL = alturaSolo(x - 30, z), eR = alturaSolo(x + 30, z);
          var eU = alturaSolo(x, z - 30), eD = alturaSolo(x, z + 30);
          var sombra = 0.68 + 0.32 * Math.max(0, Math.min(1, 0.5 + ((eR - eL) * 0.55 + (eD - eU) * 0.55) / 90));
          var base = [
            [0.78, 0.63, 0.44], [0.72, 0.58, 0.41], [0.68, 0.54, 0.39], [0.72, 0.52, 0.36], [0.60, 0.44, 0.33]
          ][Math.min(4, Math.floor(f * 5))];
          if (f > 0.72) base = [0.55, 0.42, 0.33];              // alto: rocha
          // mancha de arbusto: variação fina senoidal (barata)
          // ruído de valor em 3 oitavas: 300 m (lavagem), 90 m (mancha de areia), 25 m (crosta).
          // Sem isso o deserto lê como um plano bege — o detalhe da textura some no mipmap.
          var n1 = vnoise(x / 300, z / 300), n2 = vnoise(x / 90 + 7.3, z / 90 - 2.1),
              n3 = vnoise(x / 25 - 3.4, z / 25 + 5.9);
          var m = 0.66 + 0.34 * n1 + 0.16 * (n2 - 0.5) + 0.07 * (n3 - 0.5);
          // LAVAGEM SECA: faixas claras que cortam o deserto em diagonal (crosta de sal/areia)
          var lav = vnoise((x * 0.9 + z * 0.35) / 420, (z * 0.9 - x * 0.35) / 420);
          m += 0.18 * smoothstep(0.62, 0.78, lav);
          cor[o] = base[0] * sombra * m; cor[o + 1] = base[1] * sombra * m; cor[o + 2] = base[2] * sombra * m;
        }
      }
      var q = 0;
      for (var j2 = 0; j2 < nz - 1; j2++) for (var i2 = 0; i2 < nx - 1; i2++) {
        var a = j2 * nx + i2, b = a + 1, c = a + nx, d = c + 1;
        // ordem CCW vista de cima (+Y): (a,b,c) e (b,d,c). Antes estava invertida.
        ind[q++] = a; ind[q++] = b; ind[q++] = c; ind[q++] = b; ind[q++] = d; ind[q++] = c;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(new THREE.BufferAttribute(ind, 1));
      g.computeVertexNormals();
      var t = texTerra(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1);
      // cor assada no vértice (hillshade do DEM) + detalhe da textura: nada de luz por pixel
      obj.terreno = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, map: t, side: THREE.DoubleSide }));
      MALHA = { nx: nx, nz: nz, pos: pos };   // para assentar props na superfície que aparece
      obj.terreno.name = 'terreno';
      scene.add(obj.terreno);
      obj.terrenoInfo = { nx: nx, nz: nz, cell: (XW / (meta.W - 1) * passo).toFixed(1) };
    }

    // ------------------------------------------------------------ pista
    function fita(larg, off, dy, mat, uvEsc) {
      var vert = [], uv = [], ind = [], n = pts.length;
      for (var i = 0; i < n; i++) {
        var p = pts[i], pr = pts[Math.max(0, i - 1)], nx2 = pts[Math.min(n - 1, i + 1)];
        var dx = nx2.x - pr.x, dz = nx2.z - pr.z, m = Math.hypot(dx, dz) || 1;
        dx /= m; dz /= m;
        var ax = -dz, az = dx;                    // normal lateral
        var cx = p.x + ax * off, cz = p.z + az * off;
        vert.push(cx + ax * larg / 2, p.y + dy, cz + az * larg / 2,
                  cx - ax * larg / 2, p.y + dy, cz - az * larg / 2);
        uv.push(0, p.km * uvEsc, 1, p.km * uvEsc);
      }
      for (var q = 0; q < n - 1; q++) {
        var r0 = q * 2, r1 = r0 + 1, r2 = r0 + 2, r3 = r0 + 3;
        ind.push(r0, r2, r1, r1, r2, r3);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vert, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ind); g.computeVertexNormals();
      var mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }

    // SAIA do acostamento: 2 vértices por estação (borda da pista na cota do asfalto e borda
    // externa na cota do terreno), formando o aterro que encosta no chão.
    function saia(dentro, fora, lado, mat) {
      var vert = [], ind = [], n = pts.length;
      for (var i = 0; i < n; i++) {
        var p = pts[i], pr = pts[Math.max(0, i - 1)], nx2 = pts[Math.min(n - 1, i + 1)];
        var dx = nx2.x - pr.x, dz = nx2.z - pr.z, m = Math.hypot(dx, dz) || 1;
        dx /= m; dz /= m;
        var ax = -dz * lado, az = dx * lado;
        var xi = p.x + ax * dentro, zi = p.z + az * dentro;
        var xo = p.x + ax * fora, zo = p.z + az * fora;
        var yo = alturaMalha(xo, zo) - 0.03;
        vert.push(xi, p.y + 0.13, zi, xo, Math.min(yo, p.y), zo);
      }
      for (var q = 0; q < n - 1; q++) {
        var r0 = q * 2, r1 = r0 + 1, r2 = r0 + 2, r3 = r0 + 3;
        ind.push(r0, r2, r1, r1, r2, r3);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vert, 3));
      g.setIndex(ind); g.computeVertexNormals();
      var mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }

    function montaPista() {
      var ta = texAsfalto();
      ta.wrapS = ta.wrapT = THREE.RepeatWrapping;
      ta.repeat.set(1, 1);
      var matAsf = new THREE.MeshLambertMaterial({
        map: ta, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
      });
      var matAcost = new THREE.MeshBasicMaterial({ color: 0x8f7450 });
      // ACOSTAMENTO EM SAIA: a borda de dentro fica na cota do asfalto e a de fora desce até a
      // cota do TERRENO naquele ponto — assim o acostamento encosta no chão em vez de flutuar.
      obj.acostE = saia(4.8, 13.0, -1, matAcost);
      obj.acostD = saia(4.8, 13.0, 1, matAcost);
      obj.asfalto = fita(9.6, 0, 0.14, matAsf, 1 / 26);

      // faixa amarela dupla + bordas brancas: geometria própria, colada no asfalto
      var matAmarelo = new THREE.MeshBasicMaterial({ color: 0xbfa02a, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      var matBranco = new THREE.MeshBasicMaterial({ color: 0xd9d6cc, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      obj.faixaE = fita(0.14, -0.13, 0.155, matAmarelo, 1);
      obj.faixaD = fita(0.14, 0.13, 0.155, matAmarelo, 1);
      obj.bordaE = fita(0.12, -4.55, 0.152, matBranco, 1);
      obj.bordaD = fita(0.12, 4.55, 0.152, matBranco, 1);
    }

    // ------------------------------------------------------------ instancing
    function inst(geo, mat, lista, cor) {
      var im = new THREE.InstancedMesh(geo, mat, lista.length);
      var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
      var e = new THREE.Euler();
      for (var i = 0; i < lista.length; i++) {
        var o = lista[i];
        e.set(o.rx || 0, o.ry || 0, o.rz || 0);
        q.setFromEuler(e);
        v.set(o.x, o.y, o.z); s.set(o.sx, o.sy || o.sx, o.sz || o.sx);
        m4.compose(v, q, s); im.setMatrixAt(i, m4);
        if (cor && o.cor) im.setColorAt(i, o.cor);
      }
      im.instanceMatrix.needsUpdate = true;
      // r132: InstancedMesh não tem computeBoundingSphere em todo build — e como
      // frustumCulled é false, o frustum não precisa da esfera.
      im.frustumCulled = false;
      scene.add(im);
      return im;
    }

    // ------------------------------------------------------------ mobiliário da estrada
    function mobiliario() {
      var r = rand(77);
      var balizas = [], totens = [], mour = [], postes = [];
      for (var i = 10; i < pts.length - 10; i += 5) {           // a cada 25 m
        var p = pts[i], pr = pts[i - 1], nx2 = pts[i + 1];
        var dx = nx2.x - pr.x, dz = nx2.z - pr.z, m = Math.hypot(dx, dz) || 1;
        var ax = -dz / m, az = dx / m;
        for (var lado = -1; lado <= 1; lado += 2) {
          var x = p.x + ax * 5.6 * lado, z = p.z + az * 5.6 * lado;
          var y = p.y + 0.10;                                  // topo do acostamento = cota da pista
          if (y < p.y - 3.5) continue;                        // encosta: sem baliza no barranco
          balizas.push({ x: x, y: y + 0.42, z: z, sx: 1, ry: Math.atan2(dx, dz) });
        }
      }
      var geoBaliza = new THREE.BoxGeometry(0.10, 0.85, 0.10);
      inst(geoBaliza, new THREE.MeshLambertMaterial({ color: 0xe8e2d2 }), balizas);

      // guard-rail nas curvas fechadas (c > 0,55 rad em ~60 m)
      for (var k = 8; k < pts.length - 8; k += 3) {
        var q = pts[k];
        if (q.c < 0.55) continue;
        var pr2 = pts[k - 1], nx3 = pts[k + 1];
        var dx2 = nx3.x - pr2.x, dz2 = nx3.z - pr2.z, mm = Math.hypot(dx2, dz2) || 1;
        var bx = -dz2 / mm, bz = dx2 / mm;
        for (var l2 = -1; l2 <= 1; l2 += 2) {
          var gx = q.x + bx * 6.9 * l2, gz = q.z + bz * 6.9 * l2;
          var gy = alturaMalha(gx, gz);
          if (gy < q.y - 4) continue;
          mour.push({ x: gx, y: gy + 0.35, z: gz, sx: 1, ry: Math.atan2(dx2, dz2) });
        }
      }
      inst(new THREE.BoxGeometry(3.2, 0.34, 0.06), new THREE.MeshLambertMaterial({ color: 0x9aa2a8 }), mour);

      // marcos de milha (a cada 1,6 km) + escudos da 66
      var esc = texEscudo();
      var marcoGeo = new THREE.PlaneGeometry(0.62, 0.62);
      var marcoMat = new THREE.MeshBasicMaterial({ map: esc, transparent: true, side: THREE.DoubleSide });
      for (var mk = 1; mk * 1.609 < totalKm; mk++) {
        var p3 = pontoEm(mk * 1.609);
        var mm2 = Math.hypot(p3.dx, p3.dz) || 1;
        var ax3 = -p3.dz / mm2, az3 = p3.dx / mm2;
        var sx = p3.x + ax3 * 5.4, sz = p3.z + az3 * 5.4;
        var chao = p3.y + 0.10;                                // pé na cota da pista
        // normal do plano (nasce +Z) apontando para o eixo da pista
        // normal do plano aponta para o eixo da pista (+ PI: sem isso lê-se o VERSO e o texto sai espelhado)
        const frente = Math.atan2(-ax3, -az3) + Math.PI;
        totens.push({ x: sx, y: chao + 1.55, z: sz, sx: 1, ry: frente });   // escudo no topo do poste
        postes.push({ x: sx, y: chao + 0.62, z: sz, sx: 1, ry: frente });
      }
      inst(marcoGeo, marcoMat, totens);
      inst(new THREE.BoxGeometry(0.07, 1.24, 0.07), new THREE.MeshLambertMaterial({ color: 0x8b8a84 }), postes);
    }

    // ------------------------------------------------------------ vegetação e pedra
    function vegetacao() {
      var r = rand(101);
      // saguaro: tronco + 2 braços numa geometria só
      var tronco = new THREE.CylinderGeometry(0.30, 0.34, 4.2, 7, 1);
      tronco.translate(0, 2.1, 0);
      var b1 = new THREE.CylinderGeometry(0.20, 0.22, 1.5, 6, 1); b1.rotateZ(Math.PI / 2); b1.translate(0.55, 2.2, 0);
      var b1u = new THREE.CylinderGeometry(0.19, 0.19, 1.4, 6, 1); b1u.translate(1.05, 2.9, 0);
      var b2 = new THREE.CylinderGeometry(0.18, 0.20, 1.3, 6, 1); b2.rotateZ(-Math.PI / 2); b2.translate(-0.45, 3.1, 0);
      var b2u = new THREE.CylinderGeometry(0.17, 0.17, 1.2, 6, 1); b2u.translate(-0.85, 3.7, 0);
      var pC = new THREE.CylinderGeometry(0.28, 0.30, 3.0, 7, 1); pC.translate(0, 1.5, 0);  // palo verde curto

      var cactos = [], arbustos = [], pedras = [], palos = [];
      for (var i = 0; i < 620; i++) {
        var km = r() * totalKm, off = (r() < 0.5 ? -1 : 1) * (14 + r() * 320);
        var p = pontoEm(km), m = Math.hypot(p.dx, p.dz) || 1;
        var ax = -p.dz / m, az = p.dx / m;
        var x = p.x + ax * off, z = p.z + az * off;
        if (Math.abs(x) > XW / 2 - 60 || Math.abs(z) > ZN / 2 - 60) continue;
        var y = alturaSolo(x, z), s = 0.72 + r() * 0.75;
        if (r() < 0.16) cactos.push({ x: x, y: y, z: z, sx: s, ry: r() * 6.28, rz: (r() - 0.5) * 0.06 });
        else if (r() < 0.34) palos.push({ x: x, y: y, z: z, sx: 0.8 + r() * 0.5, ry: r() * 6.28 });
        else if (r() < 0.72) arbustos.push({ x: x, y: y, z: z, sx: 0.7 + r() * 0.9, ry: r() * 6.28 });
        else pedras.push({ x: x, y: y - 0.15, z: z, sx: 0.5 + r() * 1.5, ry: r() * 6.28 });
      }
      var verde = new THREE.MeshLambertMaterial({ color: 0x4d6a3a });
      inst(tronco, verde, cactos);
      // junta os braços no mesmo InstancedMesh não é possível sem merge: 4 draw calls no total
      inst(b1, verde, cactos); inst(b1u, verde, cactos);
      inst(b2, verde, cactos); inst(b2u, verde, cactos);
      inst(pC, new THREE.MeshLambertMaterial({ color: 0x6f7a46 }), palos);

      // arbusto: dois planos cruzados com textura de mato (sem billboard, barato)
      var g1 = new THREE.PlaneGeometry(1.6, 1.1); g1.translate(0, 0.55, 0);
      var g2 = g1.clone(); g2.rotateY(Math.PI / 2);
      var tm = texMato();
      var matMato = new THREE.MeshLambertMaterial({ map: tm, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
      inst(g1, matMato, arbustos);
      inst(g2, matMato, arbustos);

      inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x8a7460 }), pedras);
      // sombra de contato: mancha no pé de cada prop (é o que mata a sensação de flutuar)
      var ts = texSombra();
      var geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
      var matS = new THREE.MeshBasicMaterial({ map: ts, transparent: true, opacity: 0.42, depthWrite: false });
      var sombras = [];
      function poeSombra(lista, tam) {
        lista.forEach(function (o) {
          sombras.push({ x: o.x, y: o.y + 0.06, z: o.z, sx: tam * (o.sx || 1), ry: 0 });
        });
      }
      poeSombra(cactos, 2.6); poeSombra(palos, 2.0); poeSombra(pedras, 2.2); poeSombra(arbustos, 1.9);
      inst(geo, matS, sombras);
    }

    // ------------------------------------------------------------ assets da placa
    function assetsDaPlaca() {
      var lista = [
        { url: '/models/amb/pete_gas.glb', km: 1.5, off: -42, larg: 18, rot: 0.5 },
        { url: '/models/amb/amboy_sign.glb', km: 3.2, off: 30, larg: 12, rot: -0.4 },
        { url: '/models/amb/wigwam_motel.glb', km: 5.0, off: 52, larg: 24, rot: 0.15 },
        { url: '/models/amb/water_tower.glb', km: 6.8, off: -64, larg: 22, rot: 1.1 },
        { url: '/models/amb/williams_gas.glb', km: 8.2, off: 40, larg: 24, rot: -0.8 }
      ];
      var loader = loaderGLTF();
      var sombra = texSombra();
      lista.forEach(function (cfg) {
        var p = pontoEm(cfg.km), m = Math.hypot(p.dx, p.dz) || 1;
        var ax = -p.dz / m, az = p.dx / m;
        var x = p.x + ax * cfg.off, z = p.z + az * cfg.off;
        if (Math.abs(x) > XW / 2 - 80 || Math.abs(z) > ZN / 2 - 80) return;
        var y = alturaMalha(x, z);
        loader.load(cfg.url, function (g) {
          var root = g.scene;
          root.traverse(function (o) {
            if (o.isMesh) {
              if (!o.material.map) o.material.color = new THREE.Color(0xb8ab96);
              o.material.side = THREE.FrontSide; o.castShadow = false;
            }
          });
          // TRELLIS devolve a peça sobre uma LAJE de corte (base do diorama). Ela aparece como
          // um tabuleiro escuro no chão: some com qualquer malha muito chata e muito larga.
          var box0 = new THREE.Box3().setFromObject(root), tam0 = new THREE.Vector3();
          box0.getSize(tam0);
          root.traverse(function (o) {
            if (!o.isMesh) return;
            var b = new THREE.Box3().setFromObject(o), t2 = new THREE.Vector3();
            b.getSize(t2);
            if (t2.y < tam0.y * 0.06 && Math.max(t2.x, t2.z) > Math.max(tam0.x, tam0.z) * 0.5) o.visible = false;
          });
          var box = new THREE.Box3().setFromObject(root), tam = new THREE.Vector3();
          box.getSize(tam);
          var k = cfg.larg / Math.max(tam.x, tam.z, 0.001);
          root.scale.setScalar(k);
          root.rotation.y = Math.atan2(p.dx, p.dz) + cfg.rot;
          root.position.set(x, y, z);
          root.updateMatrixWorld(true);
          // CORREÇÃO DE PÉ NO CHÃO: mede a caixa no MUNDO e desce até a cota do terreno.
          // Duas passadas porque alguns GLB têm base/diorama com offset interno.
          for (var it = 0; it < 3; it++) {
            var bb = new THREE.Box3().setFromObject(root);
            var delta = bb.min.y - y;
            if (Math.abs(delta) < 0.02) break;
            root.position.y -= delta;
            root.updateMatrixWorld(true);
          }
          var bbF = new THREE.Box3().setFromObject(root);
          console.log('[real] ' + cfg.url.split('/').pop() + ' pé em ' + bbF.min.y.toFixed(2) +
                      ' (terreno ' + y.toFixed(2) + ') altura ' + (bbF.max.y - bbF.min.y).toFixed(1) + ' m');
          // a laje de corte do TRELLIS fica enterrada: enterra 5% da altura da peça
          root.position.y -= (bb.max.y - bb.min.y) * 0.09;
          root.name = 'cenario';
          scene.add(root);
          // sombra de contato (sem shadow map): mancha no pé
          var w = Math.max(tam.x, tam.z) * k * 1.35;
          var bl = new THREE.Mesh(new THREE.PlaneGeometry(w, w),
            new THREE.MeshBasicMaterial({ map: sombra, transparent: true, opacity: 0.55, depthWrite: false }));
          bl.rotation.x = -Math.PI / 2; bl.position.set(x, y + 0.05, z);
          scene.add(bl);
        }, undefined, function () { console.log('[real] asset falhou: ' + cfg.url); });
      });
    }

    // ------------------------------------------------------------ carro
    var carro = null, rodas = [], carroPronto = false;
    var RODAS_C5 = [
      { x: 0.748, y: 0.322, z: 1.321, r: 0.322, w: 0.265 },
      { x: 0.745, y: 0.332, z: -1.249, r: 0.332, w: 0.295 },
      { x: -0.745, y: 0.332, z: -1.249, r: 0.332, w: 0.295 },
      { x: -0.748, y: 0.322, z: 1.321, r: 0.322, w: 0.265 }
    ];
    function montaCarro() {
      var loader = loaderGLTF();
      loader.load('/models/sketchfab/c5_amb.glb', function (g) {
        var root = g.scene, lixo = [];
        // Os nós do GLB já aplicam -90° em X (medido: bbox mundo 2,044 x 1,114 x 4,422,
        // altura no Y e comprimento no Z). Rotacionar de novo deitava o carro.
        root.traverse(function (o) {
          if (!o.isMesh) return;
          o.frustumCulled = false;
          var mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(function (m) {
            if (!m) return;
            var nome = m.name || '';
            if (/pflow|flow/i.test(nome + '|' + (o.name || ''))) { o.visible = false; lixo.push(o); return; }
            if (/glass|vidro/i.test(nome + '|' + (o.name || ''))) {
              m.transparent = true; m.opacity = 0.26; m.depthWrite = false;
              m.side = THREE.DoubleSide; if (m.color) m.color.setHex(0x22303a);
            } else if (/^pickup$/.test(nome) && m.color) {
              m.color.setHex(opcoes.cor || 0x9c1414);          // corpo: vermelho Corvette
            }
            m.side = m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;
          });
        });
        lixo.forEach(function (o) { if (o.parent) o.parent.remove(o); });   // fora da árvore
        var wrap = new THREE.Group(); wrap.add(root);
        var box = new THREE.Box3().setFromObject(wrap), tam = new THREE.Vector3();
        box.getSize(tam);
        var k = 4.56 / Math.max(tam.z, tam.x, 0.001);      // comprimento real do C5: 4,56 m
        wrap.scale.setScalar(k);
        box.setFromObject(wrap);
        wrap.position.y = -box.min.y;                      // pé no chão por medida
        carro = new THREE.Group(); carro.add(wrap); scene.add(carro); obj.carro = carro; obj.wrap = wrap;
        carro.userData.larg = Math.max(tam.x, tam.z) * k;

        // rodas: posições derivadas da CAIXA MEDIDA do corpo (o mesmo carro, em qualquer escala).
        // Proporções do Z06: roda a 36,7% da meia-largura, eixos a +30% e -28,3% do comprimento,
        // raio 7,3% do comprimento, banda 6% do comprimento.
        var WL = tam.z * k, WW = tam.x * k;
        var ESPEC = [
          { x: 0.367 * WW, z: 0.300 * WL },
          { x: 0.367 * WW, z: -0.283 * WL },
          { x: -0.367 * WW, z: -0.283 * WL },
          { x: -0.367 * WW, z: 0.300 * WL }
        ];
        console.log('[real] carro medido: ' + WW.toFixed(2) + ' x ' + (tam.y * k).toFixed(2) + ' x ' + WL.toFixed(2) + ' m');
        RODA.carregarMatriz('/models/rodas/alloy_wheels.glb', function (err, matriz) {
          if (err || !matriz) { console.log('[real] matriz de roda falhou'); carroPronto = true; return; }
          var G = new THREE.Group(); G.name = 'rodas';
          ESPEC.forEach(function (w) {
            var raio = 0.073 * WL, larg = 0.060 * WL;
            var r = RODA.gerarDaMatriz(matriz, { raio: raio, largura: larg, aro: 0.67, acabamento: 'prata' });
            r.position.set(w.x, raio, w.z);
            G.add(r); rodas.push(r);
          });
          carro.add(G);
          carroPronto = true;
        });
        var sombra = texSombra();
        var bl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.2),
          new THREE.MeshBasicMaterial({ map: sombra, transparent: true, opacity: 0.6, depthWrite: false }));
        bl.rotation.x = -Math.PI / 2; bl.position.y = 0.02; carro.add(bl);
      }, undefined, function () { console.log('[real] carro falhou'); });
    }

    // ------------------------------------------------------------ direção
    var est = { km: 0, v: 0, modo: 0 };
    var MODOS = ['perseguição', 'capô', 'lado', 'alto'];
    var teclas = {};
    global.addEventListener('keydown', function (e) {
      teclas[e.code] = true;
      if (e.code === 'KeyC') { est.modo = (est.modo + 1) % MODOS.length; pintaChips(); }
      if (['ArrowUp', 'ArrowDown', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    });
    global.addEventListener('keyup', function (e) { teclas[e.code] = false; });

    var chips = document.getElementById('cams');
    function pintaChips() {
      if (!chips) return;
      chips.innerHTML = '';
      MODOS.forEach(function (m, i) {
        var d = document.createElement('div');
        d.className = 'chip'; d.textContent = m;
        if (i === est.modo) d.setAttribute('data-on', '1');
        d.onclick = function () { est.modo = i; pintaChips(); };
        chips.appendChild(d);
      });
    }

    var tAnt = 0, fps = 0, acc = 0, nq = 0;
    function quadro(t) {
      requestAnimationFrame(quadro);
      var dt = Math.min(0.05, (t - tAnt) / 1000 || 0.016); tAnt = t;
      acc += dt; nq++; if (acc > 0.5) { fps = nq / acc; acc = 0; nq = 0; }

      // velocidade: acelera com W/↑, freia com S/↓, arrasto natural
      var acel = 5.6, freio = 12.0;
      if (teclas.KeyW || teclas.ArrowUp) est.v += acel * dt;
      else if (teclas.KeyS || teclas.ArrowDown || teclas.Space) est.v -= freio * dt;
      else est.v -= 1.6 * dt;
      est.v = Math.max(0, Math.min(58, est.v));                  // 0..209 km/h

      est.km += est.v * dt / 1000;
      if (est.km > totalKm - 0.02) est.km = 0;                    // volta pro começo

      var p = pontoEm(est.km), m = Math.hypot(p.dx, p.dz) || 1;
      var dirx = p.dx / m, dirz = p.dz / m;

      if (carro) {
        carro.position.set(p.x, p.y + 0.30, p.z);
        var yaw = Math.atan2(dirx, dirz);
        carro.rotation.y = yaw;
        // inclinação: lê a cota 6 m antes e depois
        var pA = pontoEm(Math.max(0, est.km - 0.008)), pD = pontoEm(est.km + 0.008);
        carro.rotation.x = -Math.atan2(pD.y - pA.y, Math.max(1, Math.hypot(pD.x - pA.x, pD.z - pA.z)));
        carro.rotation.z = 0;
        for (var i = 0; i < rodas.length; i++) {
          rodas[i].rotation.x += (est.v * dt) / (i < 2 ? 0.332 : 0.322);
          if (i >= 2) rodas[i].rotation.y = Math.max(-0.25, Math.min(0.25, p.c * 0.9));
        }
      }

      // câmera
      var alvoY = p.y + 0.30;
      if (est.modo === 0) {                                       // perseguição
        var d = 8.2, h = 3.0;
        camera.position.set(p.x - dirx * d, alvoY + h, p.z - dirz * d);
        camera.lookAt(p.x + dirx * 14, alvoY + 1.1, p.z + dirz * 14);
      } else if (est.modo === 1) {                                // capô
        camera.position.set(p.x + dirx * 0.45, alvoY + 1.06, p.z + dirz * 0.45);
        camera.lookAt(p.x + dirx * 30, alvoY + 0.92, p.z + dirz * 30);
      } else if (est.modo === 2) {                                // lado
        var ax = -dirz, az = dirx;
        camera.position.set(p.x + ax * 9.5, alvoY + 2.0, p.z + az * 9.5);
        camera.lookAt(p.x, alvoY + 0.7, p.z);
      } else {                                                    // alto
        camera.position.set(p.x - dirx * 26, alvoY + 21, p.z - dirz * 26);
        camera.lookAt(p.x + dirx * 20, alvoY, p.z + dirz * 20);
      }
      grupoCeu.position.copy(camera.position);

      R.render(scene, camera);
      info.calls = R.info.render.calls; info.tri = R.info.render.triangles;
      info.km = est.km; info.alt = p.y + 0.30; info.vel = est.v * 3.6; info.fps = fps;
      pintaInfo();
      window.__dados = info;
    }

    var hud = document.getElementById('dados');
    var nomeHud = document.getElementById('prova');
    var ult = 0;
    function pintaInfo(force) {
      var agora = performance.now();
      if (!force && agora - ult < 220) return;
      ult = agora;
      if (hud) hud.textContent = est.km.toFixed(2) + ' km · ' + Math.round(info.vel) + ' km/h · '
        + Math.round(info.alt) + ' m · ' + info.calls + ' calls · ' + (info.tri / 1000).toFixed(0) + 'k tri · '
        + info.fps.toFixed(0) + ' fps';
    }
    // -- loader único (todos os GLB da casa são Draco)
    function loaderGLTF() {
      var l = new THREE.GLTFLoader();
      if (THREE.DRACOLoader) {
        var d = new THREE.DRACOLoader(); d.setDecoderPath('/models/draco/');
        l.setDRACOLoader(d);
      }
      return l;
    }

    // ------------------------------------------------------------ carga
    fetch('/_lab/piloto.json').then(function (r) { return r.json(); }).then(function (m) {
      meta = m; pts = m.pontos; totalKm = m.total_km;
      XW = (m.bbox[2] - m.bbox[0]) * 111320 * Math.cos(m.lat0 * Math.PI / 180);
      ZN = (m.bbox[3] - m.bbox[1]) * 111320;
      return fetch('/_lab/piloto.bin').then(function (r) { return r.arrayBuffer(); });
    }).then(function (buf) {
      DEM = new Int16Array(buf);
      if (nomeHud) {
        nomeHud.innerHTML = '<b>Rota 66 — Painted Desert (AZ)</b><br>' +
          totalKm.toFixed(2) + ' km de traçado OSM a 5 m · ' + pts.length + ' pontos<br>' +
          'DEM USGS 3DEP: ' + meta.W + '×' + meta.H + ' (' + meta.celula_m[0].toFixed(1) + ' m/célula, fonte 1 m)<br>' +
          'relevo ' + meta.elev_min + ' a ' + meta.elev_max + ' m · cota da pista lida no DEM';
      }
      montaCorredor();
      // piso distante: o recorte tem 8,9 x 4,6 km e a vista alcança ~7 km; sem este piso
      // a borda do terreno aparecia contra o céu (a "faixa clara" no horizonte).
      var piso = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000),
        new THREE.MeshBasicMaterial({ color: 0xc3a880 }));
      piso.rotation.x = -Math.PI / 2;
      piso.position.set(0, meta.elev_min - 40, 0);
      piso.name = 'piso_distante';
      scene.add(piso);
      montaTerreno();
      // recota o traçado na SUPERFÍCIE DESENHADA: pista, carro, balizas e assets passam a usar a
      // mesma cota do terreno, então nada fica suspenso nem enterrado.
      for (var ip = 0; ip < pts.length; ip++) {
        pts[ip].y = alturaMalha(pts[ip].x, pts[ip].z);
      }
      // re-suaviza o perfil na malha (degrau de 16 m senão aparece como ondulação serrilhada)
      var ys2 = pts.map(function (q) { return q.y; });
      for (var is = 0; is < pts.length; is++) {
        var j0 = Math.max(0, is - 6), j1 = Math.min(pts.length - 1, is + 6), ac = 0, nn = 0;
        for (var jj = j0; jj <= j1; jj++) { ac += ys2[jj]; nn++; }
        pts[is].y = ac / nn;
      }
      montaPista();
      mobiliario();
      vegetacao();
      assetsDaPlaca();
      montaCarro();
      pintaChips();
      pintaInfo(true);
      window.__real = { scene: scene, camera: camera, obj: obj, R: R, meta: meta, pts: pts };
      requestAnimationFrame(quadro);
    });
  };
})(window);
