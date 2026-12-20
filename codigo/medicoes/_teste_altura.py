import json
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(400)
    pg.keyboard.press("1")
    pg.wait_for_timeout(300)
    for alt in ("1.17", "1.32", "1.45", "1.58"):
        pg.evaluate("([s,v])=>{const i=document.querySelector(s);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}", ["#pvalt", alt])
        pg.wait_for_timeout(300)
        pg.screenshot(path="/root/arrancada/_alt" + alt.replace(".", "") + ".png")
        print("alt", alt)
    b.close()
