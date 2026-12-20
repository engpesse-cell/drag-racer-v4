import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
P = "()=>{const e=window.MOTO4.estado();const l=window.MOTO4.lane();return {kmh:Math.round(l.kmh),lean:l.lean,lane:+l.lane.toFixed(1),p:window.BRIGA.prova()}}"

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(600)
    pg.keyboard.down("w")
    pg.wait_for_timeout(6000)
    for i in range(10):
        pg.keyboard.press("d")
        r = pg.evaluate(P)
        print("D", i, json.dumps(r["p"]["ultimo"]), r["p"]["lado"], "pt", r["p"]["pontos"])
        pg.wait_for_timeout(400)
    print("ESTADO", json.dumps(pg.evaluate(P), ensure_ascii=False))
    pg.keyboard.up("w")
    pg.screenshot(path="/root/arrancada/_r_pov.png")
    b.close()
