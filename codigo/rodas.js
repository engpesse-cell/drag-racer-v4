/* rodas.js — RODA MODULAR (aro + pneu) gerada em código three.js.
 *
 * Contrato (conhecimento/CONTRATO-RODAS-GPT.md):
 *   medida do pneu no padrão de ficha: largura/aspecto R aro em polegadas (ex.: 205/60 R15)
 *   diâmetro externo = aro*25,4 + 2*(largura*aspecto/100)   [mm]
 * Aro e pneu são PEÇAS: o jogo troca a roda inteira; a física lê massa/inércia/raio.
 *
 * Unidades: 1 unidade three = 1 metro. Eixo de rotação = Z (igual ao resto do jogo).
 */
(function () {
  'use strict';
  var T = window.THREE;

  // 205/60 R15 -> { largura:0.205, aspecto:0.60, aro:15, raioExterno:0.3162, raioAro:0.1905 }
  function medePneu(larguraMm, aspecto, aroPol) {
    var largura = larguraMm / 1000;
    var raioAro = (aroPol * 25.4) / 2000;
    var alturaFlanco = largura * aspecto;
    return {
      largura: largura, aspecto: aspecto, aro: aroPol,
      raioAro: raioAro,
      raioExterno: raioAro + alturaFlanco,
      diametroNominalMm: +(raioAro * 2000 + alturaFlanco * 2000).toFixed(1)
    };
  }

  function material(cor, metal, rough) {
    return new T.MeshStandardMaterial({ color: cor, metalness: metal, roughness: rough });
  }

  /* criaRoda(spec) ->
   *   spec = { largura:205, aspecto:60, aro:15, corAro:0xb9c0c8, corPneu:0x111214,
   *            raios: 5, perfilEsportivo: false }
   * Devolve THREE.Group com userData.roda = { raio, largura, massa } (a física lê daqui).
   */
  function criaRoda(spec) {
    spec = spec || {};
    var m = medePneu(spec.largura || 205, (spec.aspecto || 60) / 100, spec.aro || 15);
    var g = new T.Group();
    var larg = m.largura;

    // ---- PNEU: perfil de revolução (aro -> ombro -> banda), sem tampa (a roda é oca)
    var pts = [];
    var rAro = m.raioAro + 0.006;          // talão
    var rOmb = m.raioExterno - 0.018;      // ombro
    var rBanda = m.raioExterno;
    pts.push(new T.Vector2(rAro, -larg / 2));
    pts.push(new T.Vector2(rOmb, -larg / 2));
    pts.push(new T.Vector2(rBanda - 0.004, -larg / 2 + 0.012));
    pts.push(new T.Vector2(rBanda, -larg / 2 + 0.032));
    pts.push(new T.Vector2(rBanda, larg / 2 - 0.032));
    pts.push(new T.Vector2(rBanda - 0.004, larg / 2 - 0.012));
    pts.push(new T.Vector2(rOmb, larg / 2));
    pts.push(new T.Vector2(rAro, larg / 2));
    var geoPneu = new T.LatheGeometry(pts, 40);
    geoPneu.rotateX(Math.PI / 2);          // eixo de giro no Z
    var pneu = new T.Mesh(geoPneu, material(spec.corPneu === undefined ? 0x111214 : spec.corPneu, 0.02, 0.94));
    pneu.castShadow = true; pneu.name = 'pneu';
    g.add(pneu);

    // ---- ARO: barril + disco + raios
    var aroMat = material(spec.corAro === undefined ? 0xb9c0c8 : spec.corAro, 0.85, 0.3);
    var barril = new T.Mesh(new T.CylinderGeometry(m.raioAro, m.raioAro, larg * 0.86, 32, 1, true), aroMat);
    barril.rotation.x = Math.PI / 2; barril.name = 'aro-barril';
    g.add(barril);

    var disco = new T.Mesh(new T.CylinderGeometry(m.raioAro * 0.92, m.raioAro * 0.92, 0.012, 32), aroMat);
    disco.rotation.x = Math.PI / 2; disco.position.z = -larg * 0.06; disco.name = 'aro-disco';
    g.add(disco);

    var cubo = new T.Mesh(new T.CylinderGeometry(m.raioAro * 0.26, m.raioAro * 0.26, larg * 0.5, 20), aroMat);
    cubo.rotation.x = Math.PI / 2; cubo.name = 'aro-cubo';
    g.add(cubo);

    var nRaios = spec.raios || 5;
    for (var i = 0; i < nRaios; i++) {
      var ang = (i / nRaios) * Math.PI * 2;
      var raio = new T.Mesh(new T.BoxGeometry(m.raioAro * 0.17, m.raioAro * 0.86, larg * 0.22), aroMat);
      raio.position.set(Math.cos(ang) * m.raioAro * 0.42, Math.sin(ang) * m.raioAro * 0.42, larg * 0.06);
      raio.rotation.z = ang - Math.PI / 2;
      raio.name = 'aro-raio';
      g.add(raio);
    }

    // ---- DISCO DE FREIO E PINÇA (regra do contrato: disco gira com o cubo, pinça NÃO)
    var freioMat = material(0x3a3f45, 0.6, 0.55);
    var discoF = new T.Mesh(new T.CylinderGeometry(m.raioAro * 0.78, m.raioAro * 0.78, 0.016, 28), freioMat);
    discoF.rotation.x = Math.PI / 2; discoF.position.z = -larg * 0.14; discoF.name = 'freio-disco';
    g.add(discoF);
    var pinca = new T.Mesh(new T.BoxGeometry(0.06, m.raioAro * 0.5, 0.09), material(0xc91f2c, 0.35, 0.5));
    pinca.position.set(0, m.raioAro * 0.55, -larg * 0.14); pinca.name = 'freio-pinca';
    g.add(pinca);

    g.userData.roda = {
      raio: m.raioExterno, largura: m.largura, aro: m.aro,
      raioAro: m.raioAro, diametroNominalMm: m.diametroNominalMm,
      nome: (spec.largura || 205) + '/' + (spec.aspecto || 60) + ' R' + (spec.aro || 15),
      // massa/inércia de referência: pneu ~9 kg + aro ~9 kg (esportivo leve ~7)
      massa: spec.massa || 17.5,
      inercia: 0.5 * (spec.massa || 17.5) * m.raioExterno * m.raioExterno
    };
    return g;
  }

  /* montaRodas(grupo, cfg) — pendura 4 rodas no carro.
   * cfg = { entreEixos: 2.700, bitola: 1.41, larguraPneu: 0.205, raioOriginal: 0.315,
   *         yRoda: null (auto), spec: {...} }
   * Posição: eixo dianteiro em +X, traseiro em -X; lados em ±Z (convenção do jogo).
   */
  function montaRodas(grupo, cfg) {
    var c = cfg || {};
    var L = c.entreEixos || 2.7;
    var bitola = c.bitola || 1.42;
    var spec = c.spec || {};
    var rodas = [];
    var meia = (spec.largura || 205) / 2000;      // o pneu fica metade para fora da linha da bitola
    var z = bitola / 2 - meia;
    [[L / 2, z, 'di'], [L / 2, -z, 'de'], [-L / 2, z, 'ti'], [-L / 2, -z, 'te']].forEach(function (p) {
      var r = criaRoda(spec);
      r.position.set(p[0], (c.yRoda === undefined || c.yRoda === null) ? (spec.aro ? medePneu(spec.largura || 205, (spec.aspecto || 60) / 100, spec.aro).raioExterno : 0.32) : c.yRoda, p[1]);
      r.name = 'roda_' + p[2];
      grupo.add(r);
      rodas.push(r);
    });
    grupo.userData.rodasMontadas = rodas;
    return rodas;
  }

  window.Rodas = { criaRoda: criaRoda, montaRodas: montaRodas, medePneu: medePneu };
})();
