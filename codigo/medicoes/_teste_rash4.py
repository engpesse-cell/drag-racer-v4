import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
P = "()=>{const l=window.MOTO4.lane();return {kmh:Math.round(l.kmh),p:window.BRIGA.prova()}}"

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(600)
    pg.keyboard.down("w")
    acertos = 0
    for i in range(40):
        pg.wait_for_timeout(400)
        if i % 3 == 0:
            pg.keyboard.press("d")
            pg.wait_for_timeout(150)
            pg.keyboard.press("a")
        r = pg.evaluate(P)
        if r["p"]["ultimo"]["b"]:
            acertos += 1
            print("ACERTO", i, r["kmh"], r["p"]["ultimo"], r["p"]["lado"], "pt", r["p"]["pontos"])
    pg.keyboard.up("w")
    f = pg.evaluate(P)
    print("FIM", f["kmh"], json.dumps({k: f["p"][k] for k in ("pontos", "arma", "nitro", "lado")}))
    b.close()
