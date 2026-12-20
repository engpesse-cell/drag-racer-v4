import json
from playwright.sync_api import sync_playwright

CLICA = """(txt) => {
  var t = [...document.querySelectorAll('button,.hb-bt,[role=button],a')].filter(function(e){
    var s=(e.textContent||'').trim().toUpperCase(); var r=e.getBoundingClientRect();
    return r.width>0 && getComputedStyle(e).display!=='none' && s.indexOf(txt)===0; });
  if (!t.length) return false; t[0].click(); return true; }"""

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=90000)
    import time; time.sleep(3)
    print("entrar", pg.evaluate(CLICA, "ENTRAR"), flush=True); time.sleep(1.5)
    print("jogar", pg.evaluate(CLICA, "JOGAR"), flush=True); time.sleep(1.5)
    print("moto", pg.evaluate(CLICA, "MOTO"), flush=True); time.sleep(9)
    print("ativo", pg.evaluate("() => !!window.__MOTO_ATIVO"), flush=True)
    pg.keyboard.down("w"); time.sleep(4)
    for _ in range(3):
        pg.keyboard.press("c"); time.sleep(0.5)
    pg.screenshot(path="/root/arrancada/_pov_antes.png")
    print(json.dumps(pg.evaluate("() => ({pov: window.MOTO.pov(), kmh: window.MOTO4.estado().kmh})"), ensure_ascii=False), flush=True)
    for _ in range(9):
        pg.keyboard.press("]")
    for _ in range(7):
        pg.keyboard.press(";")
    time.sleep(0.9)
    pg.screenshot(path="/root/arrancada/_pov_depois.png")
    print(json.dumps(pg.evaluate("() => window.MOTO.pov()"), ensure_ascii=False), flush=True)
    b.close()
