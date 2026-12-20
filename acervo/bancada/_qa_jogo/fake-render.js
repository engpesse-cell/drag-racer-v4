
// renderer vazio: mesma superficie de API que jogo.js usa, sem desenhar nada
(function () {
  if (!window.THREE || !window.THREE.WebGLRenderer) return;
  function Fake(p) {
    p = p || {};
    this.domElement = p.canvas || document.createElement('canvas');
    this.shadowMap = { enabled: false, type: 0, needsUpdate: false };
    this.outputEncoding = 0; this.toneMapping = 0; this.toneMappingExposure = 1;
    this._pr = 1;
    this.setPixelRatio = function (v) { this._pr = v; };
    this.getPixelRatio = function () { return this._pr; };
    this.setSize = function () {};
    this.render = function () { window.__quadros = (window.__quadros || 0) + 1; };
    this.setClearColor = function () {};
    this.setAnimationLoop = function () {};
    this.dispose = function () {};
    this.capabilities = { isWebGL2: true, maxTextureSize: 4096 };
    this.info = { render: {}, memory: {} };
  }
  THREE.WebGLRenderer = Fake;
  window.__labSemRender = true;
})();
