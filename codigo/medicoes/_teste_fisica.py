import json, time
from playwright.sync_api import sync_playwright

MED = "() => window.MOTO4 && window.MOTO4.fisica ? window.MOTO4.fisica() : {erro:'sem fisica'}"

out = []
def log(tag, d):
    out.append(tag + " " + json.dumps(d, ensure_ascii=False))
    print(out[-1], flush=True)

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(1.5)
    pg.evaluate("() => HUB.abre('jogar')"); time.sleep(0.4)
    pg.evaluate("""() => { var b=[...document.querySelectorAll('.hb-tela[data-tela="jogar"] .hb-bt')]
        .filter(function(e){ return e.textContent.trim().indexOf('Moto')===0; })[0]; b.click(); }""")
    for i in range(14):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(1.0)
    pg.mouse.click(720, 450)
    time.sleep(0.6)
    log("parado ", pg.evaluate(MED))
    pg.keyboard.down("w")
    for i in range(1, 13):
        time.sleep(0.5); log("gás %.1fs" % (i*0.5), pg.evaluate(MED))
    for k in ("e", "e", "e"):
        pg.keyboard.press(k)
        for i in range(1, 5):
            time.sleep(0.5); log("  %s+%.1fs" % (k, i*0.5), pg.evaluate(MED))
    pg.keyboard.up("w")
    with open("/root/arrancada/_medida2.txt", "w") as f:
        f.write("\n".join(out) + "\n")
    b.close()
