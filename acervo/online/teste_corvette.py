"""Corvette na pista: entra, acelera pelo teclado e mede 0-100 lendo o HUD."""
import os, json, time
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(6000)
    pg.fill("#piloto", "CLEITON")
    pg.click("button.primario")
    pg.wait_for_timeout(8000)
    print("tela:", pg.evaluate("() => document.title"))
    pg.screenshot(path="/tmp/corvette_pista0.png")
    # acelera
    pg.keyboard.down("ArrowUp")
    t0 = time.time(); marcos = {}
    while time.time() - t0 < 12:
        pg.wait_for_timeout(250)
        d = pg.evaluate("""() => {
          const t = document.body.innerText.replace(/\\s+/g,' ');
          const m = t.match(/(\\d+)\\s*km\\/h/i);
          return {kmh: m?+m[1]:null, txt: t.slice(0,220)};
        }""")
        k = d.get("kmh")
        if k is not None:
            for alvo in (60,100,150,200):
                if k >= alvo and alvo not in marcos:
                    marcos[alvo] = round(time.time()-t0, 2)
    pg.keyboard.up("ArrowUp")
    pg.screenshot(path="/tmp/corvette_pista1.png")
    print("marcos:", json.dumps(marcos))
    print("hud:", d.get("txt"))
    print("api:", pg.evaluate("() => JSON.stringify(Object.keys(window.ARRANCADA_ACOES||{}))"))
    b.close()
