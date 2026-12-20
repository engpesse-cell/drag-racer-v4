import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
S = """([sel,v])=>{const i=document.querySelector(sel);if(!i)return 'sem';i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));return i.value}"""
D = """()=>{const w=window.MOTO4.cameraWorld();return {dz:+(w.pos[2]-w.moto[2]).toFixed(2),dx:+(w.pos[0]-w.moto[0]).toFixed(2),lean:window.MOTO4.lane().lean,kmh:Math.round(window.MOTO4.lane().kmh)}}"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(500)
    pg.keyboard.down("w")
    pg.wait_for_timeout(4000)
    a = pg.evaluate(D)
    pg.keyboard.down("n")
    pg.wait_for_timeout(1800)
    c = pg.evaluate(D)
    pg.keyboard.up("n")
    print("NITRO antes", a, "durante", c, "nitro", pg.evaluate("()=>window.BRIGA.prova().nitro"))
    pg.screenshot(path="/root/arrancada/_rash_pov.png")
    for peso in ("0", "100"):
        print("pvpeso=", pg.evaluate(S, ["#pvpeso", peso]))
        pg.keyboard.down("ArrowRight")
        pg.wait_for_timeout(1600)
        print("  inclinando peso", peso, pg.evaluate(D))
        pg.screenshot(path="/root/arrancada/_rash_peso" + peso + ".png")
        pg.keyboard.up("ArrowRight")
        pg.wait_for_timeout(1800)
        print("  volta       ", pg.evaluate(D))
    pg.keyboard.up("w")
    print("HUD", pg.evaluate("()=>{const e=document.querySelector('#brigaHud')||document.querySelector('[id*=briga]');return e?e.textContent.replace(/\\s+/g,' ').slice(0,120):'sem hud'}"))
    b.close()
