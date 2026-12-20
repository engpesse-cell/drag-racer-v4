import os, json, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(5000)
    pg.fill("#piloto", "CLEITON")
    pg.click("button.primario")
    pg.wait_for_timeout(3000)
    # ARCADE
    try:
        pg.get_by_text("ARCADE", exact=False).first.click()
    except Exception as e:
        print("arcade?", e)
    pg.wait_for_timeout(4000)
    pg.screenshot(path="/tmp/cv_arcade.png")
    print("texto:", pg.evaluate("() => document.body.innerText.replace(/\\s+/g,' ').slice(0,400)"))
    print("btn:", pg.evaluate("() => JSON.stringify([...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean))"))
    b.close()
