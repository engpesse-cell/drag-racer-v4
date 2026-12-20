#!/usr/bin/env python3
"""diag_custo.py — ONDE está o custo do 3D? Isola render() do resto.
A) gaps com 3D normal · B) render stubado (WebGL zerado) · C) canvas escondido."""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
JS = """() => new Promise(res => {
  const ms = window.__MS || 5000;
  const gaps = []; let last = performance.now(); const t0 = last;
  (function f(){
    const n = performance.now(); gaps.push(Math.round(n - last)); last = n;
    if (n - t0 < ms) requestAnimationFrame(f);
    else res({gaps, total: Math.round(n - t0), frames: gaps.length});
  })();
})"""


def mede(pg, ms):
    pg.evaluate("(v) => { window.__MS = v; }", ms)
    r = pg.evaluate(JS)
    g = sorted(r["gaps"]) or [0]
    fps = r["frames"] / (r["total"] / 1000)
    return "%.1f fps · %s quadros em %sms · gap max %sms · p50 %sms" % (
        fps, r["frames"], r["total"], g[-1], g[len(g) // 2])


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    print("GL:", pg.evaluate("""() => { const c = document.createElement('canvas');
        const g = c.getContext('webgl2') || c.getContext('webgl');
        const d = g.getExtension('WEBGL_debug_renderer_info');
        return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/d'; }"""))
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(500)
    print("A0) hub sem 3D   :", mede(pg, 3000))
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(500)
    pg.evaluate("() => document.querySelector('#hub [data-tela=\"garagem\"] .hb-card .hb-bt-mini').click()")
    for _ in range(120):
        if pg.evaluate("() => window.__expo3d && window.__expo3d.carro"):
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(2500)
    print("A1) 3D + carro   :", mede(pg, 8000))
    st = pg.evaluate("() => ({tri: window.__renderer.info.render.triangles, calls: window.__renderer.info.render.calls})")
    print("   cena:", st)

    pg.evaluate("() => { window.__origRender = window.__renderer.render; window.__renderer.render = function(){}; }")
    print("B) render stubado:", mede(pg, 5000))
    pg.evaluate("() => { window.__renderer.render = window.__origRender; }")

    pg.evaluate("() => { document.getElementById('pista3d').style.display = 'none'; }")
    print("C) canvas oculto :", mede(pg, 5000))
    pg.evaluate("() => { document.getElementById('pista3d').style.display = ''; }")
    b.close()
