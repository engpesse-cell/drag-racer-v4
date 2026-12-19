/* INTERNOS V8 CROSS-PLANE — dois bancos a 90°, 4 cilindros por banco, moentes a 90°.
   Medidas LS1: furo 99 mm · curso 92 · passo 111.8 · biela 150. */
(function () {
  var T = window.THREE;
  if (!T) return;

  var BORE = 0.099, STROKE = 0.092, PASS = 0.1118, R = STROKE / 2, LROD = 0.150;
  var CX = [-1.5 * PASS, -0.5 * PASS, 0.5 * PASS, 1.5 * PASS];

  var matAco = new T.MeshStandardMaterial({ color: 0xa9aeb4, metalness: 0.95, roughness: 0.30 });
  var matBiela = new T.MeshStandardMaterial({ color: 0xc6cbd1, metalness: 0.92, roughness: 0.34 });
  var matPistao = new T.MeshStandardMaterial({ color: 0xd2d7dc, metalness: 0.86, roughness: 0.32 });
  var matAnel = new T.MeshStandardMaterial({ color: 0x25282b, metalness: 0.55, roughness: 0.72 });

  function cyl(r, h, mat, seg) { return new T.Mesh(new T.CylinderGeometry(r, r, h, seg || 20), mat); }

  window.construirInternosV8 = function () {
    var raiz = new T.Group(); raiz.name = 'internos_v8';
    var _alt = new T.Vector3(0, 1, 0);
    var bancos = [];

    // virabrequim central (eixo X)
    var eixo = cyl(0.032, (CX[3] - CX[0]) + 0.34, matAco, 28);
    eixo.rotation.z = Math.PI / 2; raiz.add(eixo);

    [-1, 1].forEach(function (lado, bi) {
      var banco = new T.Group();
      banco.rotation.x = lado * Math.PI / 4;          // ±45° → 90° entre bancos
      raiz.add(banco);
      var pistoes = [], bielas = [];
      for (var i = 0; i < 4; i++) {
        var x = CX[i];
        // moente: cross-plane → 90° de defasagem entre os pares
        var ang = i * Math.PI / 2 + (lado > 0 ? 0 : Math.PI / 2);
        var br = new T.Group(); br.position.set(x, 0, 0);
        var moente = cyl(0.026, 0.034, matAco, 20); moente.rotation.z = Math.PI / 2; moente.position.set(0, R, 0);
        var contrapeso = cyl(0.048, 0.018, matAco, 24); contrapeso.rotation.z = Math.PI / 2; contrapeso.position.set(0, -R * 0.85, 0);
        br.add(moente); br.add(contrapeso); br.rotation.x = ang; banco.add(br);

        var biela = new T.Group();
        var haste = new T.Mesh(new T.BoxGeometry(0.016, LROD, 0.026), matBiela); haste.position.y = LROD / 2;
        var cg = cyl(0.030, 0.026, matBiela, 20); cg.rotation.z = Math.PI / 2;
        var cp = cyl(0.018, 0.024, matBiela, 16); cp.rotation.z = Math.PI / 2; cp.position.y = LROD;
        biela.add(haste); biela.add(cg); biela.add(cp); banco.add(biela); bielas.push(biela);

        var pistao = new T.Group();
        pistao.add(cyl(BORE / 2, 0.056, matPistao, 28));
        var topo = cyl(BORE / 2 * 0.99, 0.006, matPistao, 28); topo.position.y = 0.031; pistao.add(topo);
        var anel = new T.Mesh(new T.TorusGeometry(BORE / 2 * 0.985, 0.0018, 6, 28), matAnel);
        anel.rotation.x = Math.PI / 2; anel.position.y = 0.022; pistao.add(anel);
        pistao.name = 'pistao_' + bi + '_' + i;
        pistao.userData.banco = bi; pistao.userData.indice = i; pistao.userData.ang = ang;
        banco.add(pistao); pistoes.push(pistao);
        bielas[bielas.length - 1].userData.par = { x: x, ang: ang };
      }
      bancos.push({ grupo: banco, pistoes: pistoes, bielas: bielas });
    });

    function posiciona(theta) {
      bancos.forEach(function (b) {
        for (var i = 0; i < 4; i++) {
          var par = b.bielas[i].userData.par;
          var a = theta + par.ang;
          var yM = R * Math.cos(a), zM = R * Math.sin(a);
          var yP = yM + Math.sqrt(Math.max(0, LROD * LROD - zM * zM));
          b.pistoes[i].position.set(par.x, yP + 0.002, 0);
          b.bielas[i].position.set(par.x, yM, zM);
          var dir = new T.Vector3(0, yP - yM, -zM);
          if (dir.length() > 1e-6) b.bielas[i].quaternion.setFromUnitVectors(_alt, dir.normalize());
        }
      });
    }
    posiciona(0);
    raiz.userData.posiciona = posiciona;
    var todos = [];
    raiz.traverse(function (o) { if (o.name && o.name.indexOf('pistao_') === 0) todos.push(o); });
    raiz.userData.pistoes = todos;
    return raiz;
  };
})();
