import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(5000)
    lista = pg.evaluate("() => window.__dbgList ? window.__dbgList() : 'sem __dbgList'")
    print("carros:", lista)
    idx = None
    if isinstance(lista, list):
        for i, s in enumerate(lista):
            if s.startswith("ls "):
                idx = i
    print("idx ls:", idx)
    if idx is not None:
        pg.evaluate("(i) => window.__dbgCar(i)", idx)
        pg.wait_for_timeout(6000)
        pg.screenshot(path="/tmp/cv5_bench.png")
        pg.evaluate("() => { window.JOGO.resumeAudio(); window.JOGO.starter(); }")
        pg.wait_for_timeout(2500)
        pg.evaluate("() => { window.JOGO.ignition(); window.JOGO.setThrottle(1); }")
        t0 = time.time(); marcos = {}
        while time.time() - t0 < 9:
            pg.wait_for_timeout(200)
            s = pg.evaluate("() => window.JOGO.state()")
            v = s.get("veh") or 0
            for alvo in (60, 100, 150, 200):
                if v >= alvo and alvo not in marcos:
                    marcos[alvo] = round(time.time()-t0, 2)
        s = pg.evaluate("() => window.JOGO.state()")
        pg.screenshot(path="/tmp/cv5_rodando.png")
        print("marcos:", json.dumps(marcos), "final:", json.dumps(s))
    b.close()
