import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
OUT = []
def log(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); OUT.append(s)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    for i in range(40):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.MOTO4 && window.MOTO4.estado().aberto)"): break
    pg.evaluate("""() => { const b=[...document.querySelectorAll('div,button')]
        .find(x=>/^COME\\u00c7AR$/i.test(x.textContent.trim()) && x.getBoundingClientRect().width>40);
        if(b) b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""")
    pg.wait_for_timeout(800)

    for k in ["1", "2", "3", "4"]:
        pg.keyboard.press(k)
        pg.wait_for_timeout(350)
        log("tecla", k, "-> cam:", pg.evaluate("() => window.MOTO4.camInfo().cam"),
            "| fov:", pg.evaluate("() => window.MOTO4.camInfo().fov"),
            "| hab:", pg.evaluate("() => (document.querySelector('#motoCamHab')||{}).textContent || 'n/d'"))
        pg.screenshot(path="/root/arrancada/_cam_%s.png" % k, timeout=60000)
    open("/root/arrancada/_cam_log.txt","w").write("\n".join(OUT))
    b.close()
print("FIM")
