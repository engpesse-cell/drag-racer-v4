import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(5000)
    pg.fill("#piloto", "CLEITON"); pg.click("button.primario"); pg.wait_for_timeout(2500)
    pg.get_by_text("ARCADE", exact=False).first.click(); pg.wait_for_timeout(3500)
    # abre a ficha do Corvette C5
    try:
        pg.get_by_text("CORVETTE C5 LS1", exact=False).first.click()
    except Exception as e:
        print("card?", e)
    pg.wait_for_timeout(2500)
    pg.screenshot(path="/tmp/cv5_ficha.png")
    print("ficha txt:", pg.evaluate("() => document.body.innerText.replace(/\\s+/g,' ').slice(0,500)"))
    b.close()
