#!/usr/bin/env python3
"""diag_escala.py — o custo do 3D é FILL (resolução, artefato de software-GL)
ou GEOMETRIA (vale em qualquer aparelho)? Mede fps em 1280x800, 640x400, 320x200."""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
JS = """() => new Promise(res => {
  const ms = window.__MS || 4000;
  const gaps = []; let last = performance.now(); const t0 = last;
  (function f(){
    const n = performance.now(); gaps.push(Math.round(n - last)); last = n;
    if (n - t0 < ms) requestAnimationFrame(f);
    else res({gaps, total: Math.round(n - t0), frames: gaps.length});
  })();
})"""


def mede(pg, ms=4000):
    pg.evaluate("(v) => { window.__MS = v; }", ms)
    r = pg.evaluate(JS)
    g = sorted(r["gaps"]) or [0]
    return r["frames"] / (r["total"] / 1000), g[-1], g[len(g) // 2], r["frames"], r["total"]


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(400)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('#hub [data-tela=\"garagem\"] .hb-card .hb-bt-mini').click()")
    for _ in range(120):
        if pg.evaluate("() => window.__expo3d && window.__expo3d.carro"):
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1500)

    print("cena:", pg.evaluate("""() => { const r = window.__renderer;
        return {tri: r.info.render.triangles, calls: r.info.render.calls, geo: r.info.memory.geometries,
                tex: r.info.memory.textures, dpr: window.devicePixelRatio,
                tamanho: [r.domElement.width, r.domElement.height],
                sombras: r.shadowMap ? r.shadowMap.enabled : null}; }"""))

    for nome, (w, h) in [("1280x800", (1280, 800)), ("640x400", (640, 400)), ("320x200", (320, 200))]:
        pg.evaluate("""([w,h]) => { const r = window.__renderer;
            r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px'; }""", [w, h])
        pg.wait_for_timeout(600)
        fps, mx, p50, fr, tot = mede(pg)
        print("%-9s -> %5.1f fps · maior gap %sms · p50 %sms · %s quadros/%sms" % (nome, fps, mx, p50, fr, tot))

    # sombra desligada em 640x400 (isola shadow map)
    pg.evaluate("""() => { const r = window.__renderer; r.setSize(640,400,false);
        window.__sh = r.shadowMap.enabled; r.shadowMap.enabled = false; }""")
    fps, mx, p50, fr, tot = mede(pg)
    print("640x400 sem sombra -> %5.1f fps · maior gap %sms · p50 %sms" % (fps, mx, p50))
    b.close()
