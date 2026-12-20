"""Bancada de fluxo: copia a pagina com o WebGL neutralizado.

Por que existe: neste container o render em software (SwiftShader) leva dezenas de
segundos por quadro — a corrida nunca chega ao fim em tempo util. Aqui todo o resto
continua REAL: jogo.js, fisica, regras, HUD, DOM, eventos. So o desenho 3D e' trocado
por um renderer vazio, e a corrida passa a rodar em tempo real.

17/11: o jogo passou a carregar o 3D SOB DEMANDA (carrega-jogo.js, FILA de scripts).
Entao nao existe mais <script src="/three.min.js"> no index.html — o fake entra como
um item da FILA, logo depois do three, e o resto do hook continua igual.

Nada disto vai para producao: o arquivo gerado fica so na pasta de teste.
"""

JS_FAKE = r"""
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
"""

FAKE = "<script>\n" + JS_FAKE + "\n</script>"


def gera(origem, destino):
    """index.html do lab. Aceita as duas formas: tag do three.min.js (build antigo) ou
    carregador sob demanda (carrega-jogo.js + FILA)."""
    with open(origem, encoding="utf-8") as f:
        html = f.read()
    marca = '<script src="/three.min.js"></script>'
    if marca in html:
        html = html.replace(marca, marca + FAKE, 1)
    else:
        marca2 = '<script src="carrega-jogo.js"></script>'
        if marca2 not in html:
            raise RuntimeError("index.html sem three.min.js e sem carrega-jogo.js")
        # o fake entra antes do carregador E tambem e' injetado na FILA pelo hook abaixo
        html = html.replace(marca2, FAKE + "\n" + marca2, 1)
    with open(destino, "w", encoding="utf-8") as f:
        f.write(html)
    return destino


def ajusta_carregador(lab_dir):
    """Na copia do lab, poe um item 'fake-render.js' na FILA logo depois do three —
    assim o WebGL e' neutralizado no exato momento em que o three termina de carregar."""
    alvo = os.path.join(lab_dir, "carrega-jogo.js")
    if not os.path.exists(alvo):
        return False
    with open(alvo, encoding="utf-8") as f:
        src = f.read()
    if "fake-render.js" in src:
        return True
    novo = src.replace("    '/three.min.js',", "    '/three.min.js',\n    'fake-render.js',", 1)
    if novo == src:
        return False
    with open(alvo, "w", encoding="utf-8") as f:
        f.write(novo)
    with open(os.path.join(lab_dir, "fake-render.js"), "w", encoding="utf-8") as f:
        f.write(JS_FAKE)
    return True


import os  # noqa: E402  (usado em ajusta_carregador)

if __name__ == "__main__":
    import sys
    print(gera(sys.argv[1], sys.argv[2]))
