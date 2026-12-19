// cameras-jogador.js — CAMERAS DO JOGADOR (recuperado 21/11)
// Arquivo proprio para nao ser apagado junto com cameras.js. Ele NAO edita o
// arquivo original: injeta planos no objeto exportado (Cameras.PLANOS).
(function () {
  if (!window.Cameras || !Cameras.PLANOS) return;
  var C = Cameras.PLANOS;
  var AJ = { dist: 7.5, alt: 2.1, fov: 42, ang: 3.1416 };
  var LIM = { dist: [3, 22], alt: [0.5, 9], fov: [26, 78] };
  function lim(v, r) { return Math.min(r[1], Math.max(r[0], v)); }
  window.__ajusteCam = AJ;
  function zLado(p) { return C.lado.pos(p)[2]; }
  function zAlvo(p) { return C.lado.alvo(p)[2]; }
  C.perseguidor = {
    tipo: 'livre', mao: 0.4, dur: 0, rigido: true,
    pos: function (p) { return [p.x - AJ.dist, AJ.alt, zLado(p)]; },
    alvo: function (p) { return [p.x + 1.5, 0.95, zAlvo(p)]; },
    fov: function () { return AJ.fov; }
  };
  C.orbita = {
    tipo: 'livre', mao: 0.5, dur: 0, rigido: true,
    pos: function (p) { return [p.x - AJ.dist * Math.cos(AJ.ang), AJ.alt, zLado(p) + AJ.dist * Math.sin(AJ.ang)]; },
    alvo: function (p) { return [p.x, 0.9, zAlvo(p)]; },
    fov: function () { return AJ.fov; }
  };
  C.livre = {
    tipo: 'livre', mao: 0.6, dur: 0, rigido: true,
    pos: function (p) { return [p.x - AJ.dist * 1.25 * Math.cos(AJ.ang), AJ.alt * 1.15, zAlvo(p) + AJ.dist * 1.25 * Math.sin(AJ.ang)]; },
    alvo: function (p) { return [p.x + 0.6, 1.1, zAlvo(p)]; },
    fov: function () { return AJ.fov; }
  };
  Cameras.ajuste = function (k, v) {
    if (!(k in AJ)) return AJ;
    var r = LIM[k];
    AJ[k] = r ? lim(v, r) : v;
    if (k === 'ang') AJ.ang = ((AJ.ang % 6.2832) + 6.2832) % 6.2832;
    return AJ;
  };
  Cameras.jogador = function () {
    return ['perseguidor', 'orbita', 'livre', 'capo', 'cockpit'].filter(function (n) { return !!C[n]; });
  };
  var iJog = 0;
  Cameras.alterna = function (dir) {
    var lista = Cameras.jogador();
    if (!lista.length) return null;
    iJog = (iJog + (dir || 1) + lista.length) % lista.length;
    Cameras.usa(lista[iJog], true);
    return lista[iJog];
  };
})();
