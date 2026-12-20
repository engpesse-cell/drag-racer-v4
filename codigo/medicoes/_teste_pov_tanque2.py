import json, time
from playwright.sync_api import sync_playwright

CLICA = """(txt) => {
  var t = [...document.querySelectorAll('button,.hb-bt,[role=button],a')].filter(function(e){
    var s = (e.textContent || '').trim().toUpperCase();
    return s.indexOf(txt) === 0 && e.getBoundingClientRect().width > 40;
  });
  if (!t.length) return false;
  t[0].click(); return true;
}"""

with sync_playwright() as p:
    br = p.webkit.launch(headless=True)
    pg = br.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="domcontentloaded")
    pg.wait_for_timeout(14000)
    print("entrar", pg.evaluate(CLICA, "ENTRAR"), flush=True)
    pg.wait_for_timeout(2500)
    print("jogar", pg.evaluate(CLICA, "JOGAR"), flush=True)
    pg.wait_for_timeout(3000)
    print("moto", pg.evaluate(CLICA, "MOTO"), flush=True)
    for _ in range(25):
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
        pg.wait_for_timeout(1000)
    print("ativo", pg.evaluate("() => !!window.__MOTO_ATIVO"), flush=True)
    pg.wait_for_timeout(2500)
    pg.keyboard.down("w")
    pg.wait_for_timeout(3200)
    pg.keyboard.press("]")
    pg.wait_for_timeout(1200)
    pg.keyboard.up("w")
    print(json.dumps(pg.evaluate("() => ({pov: window.MOTO.pov(), kmh: +(window.MOTO.estado.v*3.6).toFixed(1)})")), flush=True)
    pg.screenshot(path="/root/arrancada/_pov_default.png")
    br.close()
