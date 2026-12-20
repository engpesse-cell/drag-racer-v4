#!/usr/bin/env python3
"""ISOLA A TARJA LATERAL: renderiza SO o sizing, sem cena (Designer de Interface).

Por que existe: neste host o render REAL da cena a 1440x900 consome minutos e some
por OOM (7,9 GB com swap cheia). A pergunta "tarja e' sizing?" nao precisa da cena:
precisa do mesmo caminho de codigo do jogo (three.min.js r128, wrapper de pixelRatio
do hud.js, setSize(innerWidth, innerHeight), listener de resize) limpando o canvas
com VERMELHO puro.

Resultado:
  - canvas todo vermelho                                     -> tarja 0 px: o sizing cobre a tela
  - faixa preta na esquerda/direita (qualquer largura)       -> tarja reproduzida, com o numero
Uso: python3 lab_tarja_sizing.py 1440x900 390x844
"""
import os
import sys

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

DEST = "/var/www/bancada/_lab_tarja"
SHOT = "/root/arrancada/testes/shots"
BASE = "http://127.0.0.1:8932/_lab_tarja/index.html"

HTML = """<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  html,body{margin:0;height:100%;background:#000;overflow:hidden}
  #pista3d{position:fixed;inset:0;width:100%;height:100%;display:block}
</style></head><body>
<canvas id="pista3d"></canvas>
<script src="/three.min.js"></script>
<script>
// ---- camada 1: o wrapper do hud.js (hud.js carrega antes de jogo.js)
var PIXEL = { alto: 1.6, medio: 1.2, baixo: 0.8 };
var cfg = { qualidade: 'alto' };
var el = {};
(function instalaRenderer() {
  var T = window.THREE;
  if (!T || !T.WebGLRenderer || T.WebGLRenderer.__arrancada) return;
  var Orig = T.WebGLRenderer;
  function W(p) {
    var r = new Orig(p);
    el.renderer = r;
    if (r.setPixelRatio) {
      var origSet = r.setPixelRatio.bind(r);
      r.setPixelRatio = function (v) {
        var dpr = window.devicePixelRatio || 1;
        var teto = Math.min(dpr, PIXEL[cfg.qualidade] || 1.6);
        return origSet(Math.min(v, teto));
      };
    }
    return r;
  }
  W.prototype = Orig.prototype;
  W.__arrancada = true;
  T.WebGLRenderer = W;
})();

// ---- camada 2: montaCena() do jogo.js (linhas 176-207, copiado)
var renderer, scene, camera;
(function montaCena() {
  var cv = document.getElementById('pista3d');
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !/Mobi/i.test(navigator.userAgent),
    powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0xff0000, 1);          // a tela inteira TEM de ser vermelha
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(24, window.innerWidth / window.innerHeight, 0.08, 900);
  addEventListener('resize', function () {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });
  renderer.render(scene, camera);
})();

window.__meas = function () {
  var cv = document.getElementById('pista3d');
  var r = cv.getBoundingClientRect();
  var gl = renderer.getContext();
  var vp = gl.getParameter(gl.VIEWPORT);
  var db = new THREE.Vector2();
  renderer.getDrawingBufferSize(db);
  return {
    janela: [innerWidth, innerHeight], dpr: window.devicePixelRatio,
    rect: [r.x, r.y, r.width, r.height],
    buf: [cv.width, cv.height], dbuf: [db.x, db.y],
    style: [cv.style.width, cv.style.height],
    pr: renderer.getPixelRatio(), glViewport: [vp[0], vp[1], vp[2], vp[3]],
    scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth]
  };
};
</script></body></html>
"""


def prepara():
    os.makedirs(DEST, exist_ok=True)
    with open(os.path.join(DEST, "index.html"), "w", encoding="utf-8") as f:
        f.write(HTML)
    alvo = os.path.join(DEST, "three.min.js")
    if not os.path.exists(alvo):
        os.symlink("/var/www/bancada/_arrancada/three.min.js", alvo)
    os.makedirs(SHOT, exist_ok=True)


def analisa(arq, W, H):
    a = np.asarray(Image.open(arq).convert("RGB")).astype(np.float32)
    vermelho = (a[:, :, 0] > 180) & (a[:, :, 1] < 90) & (a[:, :, 2] < 90)
    col = vermelho.mean(axis=0)          # fracao de vermelho por coluna
    lin = vermelho.mean(axis=1)
    def borda(seq):
        k = 0
        while k < len(seq) and seq[k] < 0.5:
            k += 1
        return k
    le = borda(col)
    ld = borda(col[::-1])
    at = borda(lin)
    ab = borda(lin[::-1])
    return dict(esq=le, dir=ld, topo=at, baixo=ab,
                cobertura=float(vermelho.mean()), W=W, H=H)


def main():
    vps = []
    for a in sys.argv[1:]:
        if "x" not in a:
            continue
        dim, _, dpr = a.partition("@")
        w, h = dim.split("x")
        vps.append((int(w), int(h), float(dpr) if dpr else 1.0))
    if not vps:
        vps = [(1440, 900, 1.0)]
    prepara()
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                       "--enable-unsafe-swiftshader", "--mute-audio"])
        for (W, H, DPR) in vps:
            ctx = nav.new_context(viewport={"width": W, "height": H}, device_scale_factor=DPR)
            pg = ctx.new_page()
            err = []
            pg.on("pageerror", lambda e: err.append(str(e)))
            pg.goto(BASE, wait_until="load", timeout=60000)
            pg.wait_for_function("() => !!window.__meas && !!document.querySelector('#pista3d')",
                                 timeout=30000)
            m = pg.evaluate("() => window.__meas()")
            arq = os.path.join(SHOT, "lab-tarja-%dx%d.png" % (W, H))
            pg.screenshot(path=arq, timeout=120000)
            r = analisa(arq, W, H)
            print("\n=== %dx%d @dpr %.2f ===  %s" % (W, H, DPR, arq))
            for k, v in m.items():
                print("   %-11s %s" % (k, v))
            print("   TARJA por pixel: esq %d px · dir %d px · topo %d px · baixo %d px "
                  "· cobertura vermelha %.1f%%" % (r["esq"], r["dir"], r["topo"], r["baixo"],
                                                   r["cobertura"] * 100))
            print("   pageerror: %s" % (err[:2] or 0))
            ctx.close()
        nav.close()


if __name__ == "__main__":
    main()
