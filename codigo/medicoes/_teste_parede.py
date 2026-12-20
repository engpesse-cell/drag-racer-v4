import json, time
from playwright.sync_api import sync_playwright

MED = "() => window.MOTO4 && window.MOTO4.fisica ? window.MOTO4.fisica() : {erro:'sem fisica'}"
out = []
def log(tag, d):
    out.append(tag + " " + json.dumps(d, ensure_ascii=False)); print(out[-1], flush=True)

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
    time.sleep(1.0); pg.mouse.click(720, 450); time.sleep(0.6)
    pg.keyboard.down("w")
    for i in range(1, 9):
        time.sleep(0.5); log("W %.1fs " % (i*0.5), pg.evaluate(MED))
    pg.keyboard.down("d")
    for i in range(1, 7):
        time.sleep(0.5); log("W+D %.1fs " % (2 + i*0.5), pg.evaluate(MED))
    pg.keyboard.up("d"); time.sleep(0.5)
    pg.keyboard.press("e")
    for i in range(1, 9):
        time.sleep(0.4); log("E+%.1fs " % (i*0.4), pg.evaluate(MED))
    pg.keyboard.up("w")
    with open("/root/arrancada/_medida3.txt", "w") as f:
        f.write("\n".join(out) + "\n")
    b.close()
