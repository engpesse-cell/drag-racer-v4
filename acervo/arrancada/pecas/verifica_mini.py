
import json, sys, time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/antigo.html"
SAIDA = "/root/arrancada/pecas/garagem_mini.png"
res = {"img": [], "quebradas": 0, "erros": [], "cards": 0}

with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    pg = br.new_page(viewport={"width": 720, "height": 405})
    falhas = []
    pg.on("response", lambda r: falhas.append((r.status, r.url)) if r.status >= 400 else None)
    pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
    pg.wait_for_timeout(3000)
    # entra na garagem
    try:
        pg.click("button.hb-bt", timeout=15000)
    except Exception as e:
        res["erros"].append("botao entrar: %s" % e)
    pg.wait_for_timeout(2500)
    for b in pg.query_selector_all("#hub button"):
        try:
            t = (b.inner_text() or "").lower()
            if "garagem" in t:
                b.click(); break
        except Exception:
            pass
    pg.wait_for_timeout(6000)
    res["cards"] = pg.evaluate("document.querySelectorAll('.gd-card, .card, [data-carro]').length")
    res["img"] = pg.evaluate("""() => Array.from(document.images).map(i => ({
        src: i.currentSrc || i.src, nw: i.naturalWidth, vis: i.offsetParent !== null }))""")
    res["quebradas"] = sum(1 for i in res["img"] if i["nw"] == 0)
    res["falhas_http"] = [f for f in falhas if "mini" in f[1] or "arte" in f[1]]
    res["todas_4xx"] = len(falhas)
    pg.screenshot(path=SAIDA, timeout=20000)
    br.close()

print(json.dumps(res, ensure_ascii=False, indent=1)[:3000])
