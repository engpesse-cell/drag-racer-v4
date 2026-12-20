import json, time
from playwright.sync_api import sync_playwright

MED = """() => {
  var m4 = window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : {};
  var M = window.MOTO, S = M && M.estado ? M.estado : {};
  var gu = window.__GU ? window.__GU() : {};
  return {kmh:m4.kmh, marcha:m4.marcha, rpm:m4.rpm, emb:m4.emb, slip:m4.slipEmb,
          lean:+(S.lean||0).toFixed(1), leanF:m4.leanF, alvo:m4.leanAlvo,
          lane:+(S.lane||0).toFixed(3), psi:+(S.psi||0).toFixed(3), vlat:+(S.vlat||0).toFixed(2),
          steer:gu.steer===undefined?null:+gu.steer.toFixed(2), queda:S.queda||0, aviso:S.aviso||null,
          dist:m4.dist};
}"""

out = []
def log(tag, d):
    out.append(tag + " " + json.dumps(d, ensure_ascii=False))
    print(out[-1], flush=True)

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
    pg.mouse.click(720, 450)
    time.sleep(0.8)
    log("0s     :", pg.evaluate(MED))
    pg.keyboard.down("w")
    for i in range(1, 5):
        time.sleep(1.0); log("%ds W  :" % i, pg.evaluate(MED))
    pg.keyboard.down("d")
    for i in range(1, 9):
        time.sleep(0.5); log("%.1fs W+D:" % (4 + i/2), pg.evaluate(MED))
    pg.screenshot(path="/root/arrancada/_prova_curva.png")
    pg.keyboard.up("d")
    time.sleep(1.0); log("soltei D:", pg.evaluate(MED))
    pg.keyboard.press("e")
    for i in range(1, 7):
        time.sleep(0.5); log("+%.1fs pos-E:" % (i/2), pg.evaluate(MED))
    pg.keyboard.up("w")
    with open("/root/arrancada/_medida.txt", "w") as f:
        f.write("\n".join(out) + "\n")
    b.close()
