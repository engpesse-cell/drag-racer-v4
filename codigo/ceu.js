// ceu.js — VARIANTES DE CENARIO pela URL: ?ceu=noite | entardecer | deserto
// Camada aditiva: nao edita pista.js/ambientes.js. Troca ceu, nevoa, sol e piso.
(function () {
  var m = /[?&]ceu=([a-z]+)/.exec(location.search);
  if (!m) return;
  var P = {
    noite: { ceu: 0x070b14, sol: 0.22, amb: 0.30, nevoa: [0x070b14, 90, 800], piso: 0x14161a },
    entardecer: { ceu: 0xf07a3c, sol: 0.85, amb: 0.50, nevoa: [0xf08a52, 140, 1000], piso: 0x272020 },
    deserto: { ceu: 0x8ec0e8, sol: 1.45, amb: 0.85, nevoa: [0xd9c9a8, 180, 1200], piso: 0x2a2a28 }
  }[m[1]];
  if (!P) return;
  var n = 0;
  var t = setInterval(function () {
    var S = window.__cena;
    if (!S) { if (++n > 900) clearInterval(t); return; }
    clearInterval(t);
    S.background = new THREE.Color(P.ceu);
    S.fog = new THREE.Fog(P.nevoa[0], P.nevoa[1], P.nevoa[2]);
    S.traverse(function (o) {
      if (o.isDirectionalLight) { o.intensity = P.sol; o.color.setHex(0xfff0dd); }
      if (o.isAmbientLight || o.isHemisphereLight) { o.intensity = P.amb; o.color.setHex(P.ceu); }
    });
    window.__ceu = m[1];
  }, 200);
})();
