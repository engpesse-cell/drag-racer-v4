import json, time, math
from playwright.sync_api import sync_playwright

MED = """() => {
  var M = window.MOTO;
  if (!M || !M.estado) return {erro:'sem MOTO'};
  var S = M.estado, c = S.corpo;
  var m4 = window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : {};
  return { lean: S.lean, rx: c ? +c.rotation.x.toFixed(4) : null, y: c ? +c.position.y.toFixed(4) : null,
           z: c ? +c.position.z.toFixed(4) : null, lane: S.lane,
           inL: m4.leanF, sumiu: !c, on: !!S.on, kmh: m4.kmh, marcha: m4.marcha, rpm: m4.rpm };
}"""

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: None)
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(1.5)
    pg.evaluate("() => HUB.abre('jogar')")
    time.sleep(0.4)
    pg.evaluate("""() => { var b=[...document.querySelectorAll('.hb-tela[data-tela="jogar"] .hb-bt')]
        .filter(function(e){ return e.textContent.trim().indexOf('Moto')===0; })[0]; b.click(); }""")
    for i in range(12):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(1.5)
    print("aberto:", json.dumps(pg.evaluate(MED), ensure_ascii=False))

    # reto
    pg.evaluate("() => { window.MOTO4.dirigir(0); window.MOTO4.simula(2.0, true); }")
    time.sleep(0.4)
    reto = pg.evaluate(MED)
    print("RETO :", json.dumps(reto, ensure_ascii=False))

    # curva: mesma simulação, com direção para a direita
    pg.evaluate("() => { window.MOTO4.dirigir(1); window.MOTO4.simula(2.0, true); }")
    time.sleep(0.4)
    curva = pg.evaluate(MED)
    print("CURVA:", json.dumps(curva, ensure_ascii=False))

    h, r = 0.3109, 0.3109
    def pneu(d):
        th = math.radians(d.get("lean") or 0)
        return (d["y"] or 0) - h*math.cos(th) - r, th
    a, _ = pneu(reto); bb, th = pneu(curva)
    print(f"\nlean reto {reto.get('lean')}°  -> pneu em {a:.4f}")
    print(f"lean curva {curva.get('lean')}° -> pneu em {bb:.4f}")
    print(f"DIFERENCA DE ALTURA DO PNEU: {bb-a:+.4f} m  (modelo velho dava +0,0734 a 46°)")
    pg.screenshot(path="/root/arrancada/_prova_pivo.png")
    b.close()
