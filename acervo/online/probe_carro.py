"""Estado atual do jogo do carro (Corvette) na raiz: tela + números do HUD."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    p = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    msgs = []
    p.on("console", lambda m: msgs.append(m.text[:150]))
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(9000)
    p.screenshot(path="/tmp/corvette_0.png")
    print("== console ==")
    for m in msgs[-10:]:
        print(" ", m)
    info = p.evaluate("""() => ({
        titulo: document.title,
        canvas: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height),
        api: Object.keys(window).filter(k => /^(APP|JOGO|ARR|COR)/i.test(k)),
        build: (document.getElementById('buildTag') || {}).textContent || '-'
    })""")
    print("== info ==", info)
    br.close()
