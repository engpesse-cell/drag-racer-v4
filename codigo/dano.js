window.Dano = (function () {
  var acumulado = 0, ultimo = null, T = null;

  // amassa(raiz, pontoMundo, raio, forca)
  // raio em metros, forca em metros de afundamento no centro do impacto.
  // Devolve {vertices, maxDesloca, acumulado} — e publica em window.__dano para QA.
  function amassa(raiz, pontoMundo, raio, forca) {
    T = T || window.THREE;
    if (!raiz || !T || !pontoMundo) return null;
    raio = raio || 0.45;
    forca = forca || 0.05;
    raiz.updateMatrixWorld(true);
    var t0 = (window.performance && performance.now) ? performance.now() : 0;
    var mexeu = 0, maxD = 0, malhas = 0;
    var inv = new T.Matrix4(), pl = new T.Vector3(), v = new T.Vector3(), dir = new T.Vector3(),
        centroMundo = new T.Vector3();

    raiz.traverse(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      // CULL POR ESFERA (21/11): sem isto a primeira versão varria TODAS as 11 malhas e
      // levava 434 ms numa batida — meio segundo de jogo congelado. Longe do impacto não
      // entra: só o painel que levou a batida.
      if (!o.geometry.boundingSphere && o.geometry.computeBoundingSphere) o.geometry.computeBoundingSphere();
      var bs = o.geometry.boundingSphere;
      if (bs) {
        var esc = o.matrixWorld.getMaxScaleOnAxis();
        centroMundo.copy(bs.center).applyMatrix4(o.matrixWorld);
        if (centroMundo.distanceTo(pontoMundo) > (bs.radius * esc + raio)) return;
      }
      var pos = o.geometry.attributes.position;
      inv.copy(o.matrixWorld).invert();
      pl.copy(pontoMundo).applyMatrix4(inv);
      var mudou = 0;
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        var d = v.distanceTo(pl);
        if (d > raio) continue;
        var f = 1 - d / raio;
        f = f * f * (3 - 2 * f);            // suavização: centro fundo, borda zero
        dir.copy(v).sub(pl);
        if (dir.lengthSq() < 1e-9) dir.set(0, 1, 0); else dir.normalize();
        var desl = forca * f;
        v.addScaledVector(dir, -desl);      // PARA DENTRO: afunda em direção ao impacto
        pos.setXYZ(i, v.x, v.y, v.z);
        mudou++;
        if (desl > maxD) maxD = desl;
      }
      if (mudou) {
        malhas++;
        pos.needsUpdate = true;
        if (o.geometry.computeVertexNormals) o.geometry.computeVertexNormals();
        if (o.geometry.computeBoundingSphere) o.geometry.computeBoundingSphere();
        mexeu += mudou;
      }
    });

    acumulado += maxD;
    ultimo = { vertices: mexeu, malhas: malhas, maxDesloca: +maxD.toFixed(4),
               acumulado: +acumulado.toFixed(4), raio: raio, forca: forca,
               ms: +(((window.performance && performance.now ? performance.now() : 0) - t0)).toFixed(1) };
    window.__dano = ultimo;
    return ultimo;
  }

  // conserto na loja: devolve a carroceria ao estado original recarregando o modelo
  function zerar() { acumulado = 0; ultimo = null; window.__dano = null; }

  return { amassa: amassa, zerar: zerar, total: function () { return acumulado; },
           estado: function () { return ultimo; } };
})();
