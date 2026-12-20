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
    pg.wait_for_timeout(600)
    pg.keyboard.press("2")          # persecucao: ve a moto inteira
    pg.wait_for_timeout(400)
    pg.evaluate("window.MOTO4.gas(true)")
    pg.wait_for_timeout(3000)
    pg.screenshot(path="/root/arrancada/_chase_reta.png", timeout=60000)
    log("reta:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    pg.keyboard.down("a")
    pg.wait_for_timeout(2600)
    pg.screenshot(path="/root/arrancada/_chase_curva.png", timeout=60000)
    log("curva:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    pg.keyboard.up("a")
    pg.wait_for_timeout(1200)
    pg.screenshot(path="/root/arrancada/_chase_saida.png", timeout=60000)
    log("saida:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    open("/root/arrancada/_chase_log.txt","w").write("\n".join(OUT))
    b.close()
print("FIM")
