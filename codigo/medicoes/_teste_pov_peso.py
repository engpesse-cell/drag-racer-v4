import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
D = """()=>{const w=window.MOTO4.cameraWorld();const p=window.BRIGA.prova();return {cam:w.cam,dz:+(w.pos[2]-w.moto[2]).toFixed(2),cz:+w.pos[2].toFixed(2),mz:+w.moto[2].toFixed(2),lean:+w.lean||0,l:window.MOTO4.lane().lean,kmh:Math.round(window.MOTO4.lane().kmh),lado:p.lado}}"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(500)
    pg.keyboard.press("1")
    pg.wait_for_timeout(400)
    print("MODO", pg.evaluate(D)["cam"])
    pg.keyboard.down("w")
    pg.wait_for_timeout(5000)
    print("POV", json.dumps(pg.evaluate(D)))
    pg.screenshot(path="/root/arrancada/_pv_rivais.png")
    for i in range(6):
        pg.keyboard.press("d")
        pg.wait_for_timeout(300)
    pg.screenshot(path="/root/arrancada/_pv_soco.png")
    print("POS SOCO", json.dumps(pg.evaluate(D)))
    for peso in ("0", "100"):
        pg.evaluate("([s,v])=>{const i=document.querySelector(s);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));return i.value}", ["#pvpeso", peso])
        pg.keyboard.down("ArrowRight")
        pg.wait_for_timeout(1400)
        print("PESO", peso, json.dumps(pg.evaluate(D)))
        pg.keyboard.up("ArrowRight")
        pg.wait_for_timeout(2000)
        print("  volta", json.dumps(pg.evaluate(D)))
    pg.keyboard.up("w")
    b.close()
