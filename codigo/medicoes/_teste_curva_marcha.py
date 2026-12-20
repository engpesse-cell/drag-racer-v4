import json, time
from playwright.sync_api import sync_playwright

MED = """() => {
  var M = window.MOTO, m4 = window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : {};
  if (!M || !M.estado) return {erro:'sem MOTO'};
  var S = M.estado, c = S.corpo;
  return {lean:+(S.lean||0).toFixed(1), inL:m4.leanF, rx:c?+c.rotation.x.toFixed(3):null,
          y:c?+c.position.y.toFixed(4):null, z:c?+c.position.z.toFixed(3):null, lane:+(S.lane||0).toFixed(3),
          kmh:m4.kmh, marcha:m4.marcha, rpm:m4.rpm, emb:m4.emb, dist:m4.dist};
}"""

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(1.5)
    pg.evaluate("() => HUB.abre('jogar')"); time.sleep(0.4)
    pg.evaluate("""() => { var b=[...document.querySelectorAll('.hb-tela[data-tela="jogar"] .hb-bt')]
        .filter(function(e){ return e.textContent.trim().indexOf('Moto')===0; })[0]; b.click(); }""")
    for i in range(12):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(1.2)
    pg.mouse.click(720, 450)   # foco no canvas + gesto de áudio
    time.sleep(0.8)
    print("0s  :", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.keyboard.down("w")
    for i in range(1, 6):
        time.sleep(1.0)
        print(f"{i}s W:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.keyboard.down("d")
    for i in range(1, 5):
        time.sleep(1.0)
        print(f"{i}s W+D:", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_prova_curva.png")
    pg.keyboard.up("d")
    pg.keyboard.press("e")
    time.sleep(0.6)
    print("E (sobe marcha):", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    time.sleep(2.0)
    print("+2s :", json.dumps(pg.evaluate(MED), ensure_ascii=False))
    pg.keyboard.up("w")
    b.close()
