#!/usr/bin/env python3
"""diag_final.py — linha do tempo do caminho do dono:
   click VER EM 3D -> renderer -> CARRO em cena -> regime (gaps de quadro / long tasks).
Sem depender de estado.carro (esse campo é null mesmo com o carro na cena)."""
import json
import time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
VW, VH = 1280, 800
JS_GAPS = """(ms) => new Promise(res => {
  const gaps = []; let last = performance.now(); const t0 = last;
  (function f(){
    const n = performance.now(); gaps.push(Math.round(n - last)); last = n;
    if (n - t0 < ms) requestAnimationFrame(f);
    else res({gaps, total: Math.round(n - t0), frames: gaps.length});
  })();
})"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": VW, "height": VH})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)

    # baseline SEM 3D: o hub responde?
    g0 = pg.evaluate(JS_GAPS, 2000)
    print("baseline hub (sem 3D): %s quadros em %sms · maior gap %sms" % (
        g0["frames"], g0["total"], max(g0["gaps"])))

    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(500)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(500)
    print("garagem antes do 3D: cards=%s on=%s __jogo=%s" % tuple(pg.evaluate("""() => {
        const t = document.querySelector('#hub [data-tela="garagem"]');
        return [t.querySelectorAll('.hb-card,.hb-item').length, t.classList.contains('on'), !!window.__jogo]; }""")))

    t0 = time.time()
    pg.evaluate("() => { document.querySelector('#hub [data-tela=\"garagem\"] .hb-card .hb-bt-mini').click(); }")
    t_renderer = t_car = None
    hist = []
    while time.time() - t0 < 60:
        st = pg.evaluate("() => ({r: !!window.__renderer, e3: window.__expo3d ? {carro: window.__expo3d.carro, dist: window.__expo3d.dist} : null, est: window.__jogo ? window.__jogo.estado().estado : null, frame: window.__renderer ? window.__renderer.info.render.frame : null})")
        el = round(time.time() - t0, 2)
        hist.append((el, st["r"], st["frame"], st["e3"] and st["e3"]["carro"] is not None))
        if st["r"] and t_renderer is None:
            t_renderer = el
        if st["e3"] and st["e3"]["carro"] is not None and t_car is None:
            t_car = el
            break
        pg.wait_for_timeout(250)
    print("LINHA DO TEMPO · renderer em %ss · CARRO em cena em %ss (frame=%s)" % (
        t_renderer, t_car, hist[-1][2]))
    for h in hist[::8]:
        print("   %6.2fs renderer=%s frame=%s carro=%s" % h)

    # regime: gaps de quadro por 12 s com o carro em cena
    g1 = pg.evaluate(JS_GAPS, 12000)
    gaps = sorted(g1["gaps"])
    print("regime 3D: %s quadros em %sms (%.1f fps) · gap max %sms · p50 %sms · p90 %sms" % (
        g1["frames"], g1["total"], g1["frames"] / (g1["total"] / 1000), max(gaps),
        gaps[len(gaps) // 2], gaps[int(len(gaps) * 0.9)]))

    # clique real por coordenada, cronometrado
    xy = pg.evaluate("""() => { const b = document.querySelector('#hub .hb-tela.on .hb-voltar');
        if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; }""")
    antes = pg.evaluate("() => HUB.atual()")
    t = time.time()
    pg.mouse.click(xy[0], xy[1])
    dur = round((time.time() - t) * 1000)
    pg.wait_for_timeout(300)
    print("clique ← VOLTAR real (%s): %s -> %s · bloqueio do clique %sms" % (
        xy, antes, pg.evaluate("() => HUB.atual()"), dur))

    try:
        pg.click("#hub .hb-tela.on .hb-voltar", timeout=8000)
        print("Playwright click (evento sintético): ok")
    except Exception as e:
        print("Playwright click falhou — mensagem completa:")
        print(str(e)[:900])

    print("erros de página:", erros[:4])
    b.close()
