#!/usr/bin/env python3
"""diag_carro.py — o carro entra no 3D? o que dá 404? quanto custa um quadro?"""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1280, "height": 800})
    falhas, http4 = [], []
    pg.on("requestfailed", lambda r: falhas.append(r.url + " :: " + str(r.failure)))
    pg.on("response", lambda r: http4.append("%s %s" % (r.status, r.url)) if r.status >= 400 else None)
    pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(600)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(600)
    pg.click("#hub [data-tela='garagem'] .hb-card .hb-bt-mini", timeout=15000)
    for _ in range(60):
        if pg.evaluate("() => !!window.__renderer"):
            break
        pg.wait_for_timeout(250)
    print("boot ok, esperando 3s")
    pg.wait_for_timeout(3000)

    print("== custo de um quadro (3 renders)")
    print(pg.evaluate("""() => {
      const r = window.__renderer; const s = [];
      for (let i = 0; i < 3; i++) { const a = performance.now(); r.render(r.__scene || window.__scene || null, null); s.push(Math.round(performance.now()-a)); }
      return s;
    }""") if False else "pulado (sem acesso à scene)")

    print("== abrir exposição e observar 25s")
    print(pg.evaluate("""() => { const j = window.__jogo; const id = (j.sistemas().carro) || 'corvette_z06';
      try { return j.exposicao(id); } catch(e) { return 'erro:'+e.message; } }"""))
    for i in range(50):
        pg.wait_for_timeout(500)
        st = pg.evaluate("""() => { const j = window.__jogo; const e = j.estado();
            return {t: Math.round(performance.now()), estado: e.estado, carro: e.carro, fps: e.fps,
                    e3: window.__expo3d ? {carro: window.__expo3d.carro, comp: window.__expo3d.comp,
                                           dist: window.__expo3d.dist, fov: window.__expo3d.fov,
                                           cam: window.__expo3d.cam} : null,
                    frame: window.__renderer ? window.__renderer.info.render.frame : null}; }""")
        print(i, json.dumps(st, ensure_ascii=False)[:260])
        if st.get("e3") and st["e3"].get("carro"):
            print(">>> CARRO APARECEU no palco")
            break
    pg.screenshot(path="/tmp/regente_expo3.png")

    print("== erro exato do clique Playwright no ← VOLTAR")
    try:
        pg.click("#hub .hb-tela.on .hb-voltar", timeout=6000)
        print("clicou ok")
    except Exception as e:
        print("EXC:", str(e)[:400])

    print("== 404 / falhas de rede")
    print(json.dumps({"http4": http4[:15], "falhas": falhas[:15]}, ensure_ascii=False, indent=1))
    b.close()
