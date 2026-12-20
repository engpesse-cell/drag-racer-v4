import json, sys
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
OUT = []
def log(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); OUT.append(s)

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_function("window.MOTO4 && window.MOTO4.estado && window.MOTO4.estado().aberto", timeout=90000)
    pg.wait_for_timeout(2500)

    # COMEÇAR
    pg.evaluate("""() => { const b = [...document.querySelectorAll('div[role=button],button')]
        .find(e => e.textContent.trim() === 'COMEÇAR');
      if (b) b.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); }""")
    pg.wait_for_timeout(1200)

    # ---- 1 PILOTO PARADO ----
    pg.keyboard.press("1")
    pg.wait_for_timeout(900)
    pg.screenshot(path="/root/arrancada/_3_pov_parado.png")
    log("parado:", json.dumps(pg.evaluate("window.MOTO4.camInfo ? window.MOTO4.camInfo() : null")))

    # ---- acelera e troca marchas ----
    for i in range(14):
        pg.keyboard.down("w")
        pg.wait_for_timeout(700)
        pg.keyboard.press("e")
    pg.wait_for_timeout(600)
    pg.screenshot(path="/root/arrancada/_3_pov_alta.png")
    log("alta:", json.dumps(pg.evaluate("({e: window.MOTO4.estado(), c: window.MOTO4.camInfo()})")["c"]))

    # ---- curva inclinada em POV ----
    pg.keyboard.down("a")
    pg.wait_for_timeout(1500)
    pg.screenshot(path="/root/arrancada/_3_pov_curva.png")
    log("curva:", json.dumps(pg.evaluate("({e: window.MOTO4.estado(), c: window.MOTO4.camInfo(), r: window.MOTO.rodaInfo()})")))

    # ---- perseguição na curva: roda traseira ----
    pg.keyboard.press("2")
    pg.wait_for_timeout(900)
    pg.screenshot(path="/root/arrancada/_3_chase_curva.png")
    pg.keyboard.up("a"); pg.keyboard.up("w")
    pg.wait_for_timeout(1500)
    pg.screenshot(path="/root/arrancada/_3_chase_reta.png")
    pg.close(); br.close()

print("FIM")
