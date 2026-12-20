import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
P = "()=>{const w=window.MOTO4.cameraWorld();const p=window.BRIGA.prova();const l=window.MOTO4.lane();return {cam:w.cam,kmh:Math.round(l.kmh),emp:l.empina,lean:Math.round(l.lean),arma:p.arma,nitro:p.nitro,pts:p.pontos,lado:p.lado}}"

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1400)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(500)
    pg.keyboard.press("1")
    pg.wait_for_timeout(400)
    pg.screenshot(path="/root/arrancada/_f_parado.png")
    pg.keyboard.down("w")
    pg.wait_for_timeout(2200)
    pg.screenshot(path="/root/arrancada/_f_empinando.png")
    print("EMPINA", json.dumps(pg.evaluate(P)))
    pg.wait_for_timeout(4500)
    print("CORRENDO", json.dumps(pg.evaluate(P)))
    pg.screenshot(path="/root/arrancada/_f_correndo.png")
    pg.keyboard.press("d")
    pg.wait_for_timeout(120)
    pg.screenshot(path="/root/arrancada/_f_soco.png")
    pg.wait_for_timeout(300)
    pg.keyboard.press("a")
    pg.wait_for_timeout(120)
    pg.screenshot(path="/root/arrancada/_f_soco_esq.png")
    pg.wait_for_timeout(6000)
    print("DEPOIS", json.dumps(pg.evaluate(P)))
    pg.keyboard.up("w")
    print("HUD", pg.evaluate("()=>document.getElementById('brgHud').textContent.replace(/\\s+/g,' ')"))
    b.close()
