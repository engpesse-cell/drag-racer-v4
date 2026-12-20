import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
OUT = []

def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    OUT.append(s)

EST = """() => { const e = window.MOTO4.estado();
  return { aberto: e.aberto, kmh: e.kmh, rpm: e.rpm, marcha: e.marcha, emb: e.emb,
           canvas: (()=>{const c=[...document.querySelectorAll('canvas')].find(x=>x.style.display!=='none');
                         return c ? (c.getBoundingClientRect().width|0)+'x'+(c.getBoundingClientRect().height|0) : 'nenhum'})() }; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    pg.wait_for_timeout(1200)
    log("1) raiz:", pg.title(), "· passo", pg.evaluate("window.__inicio.passo()"))

    pg.evaluate("() => [...document.querySelectorAll('button')].find(x=>/^Jogar$/i.test(x.textContent.trim())).click()")
    pg.wait_for_timeout(600)
    pg.evaluate("() => [...document.querySelectorAll('#op-modo .opcao')].find(x=>/Arrancada/i.test(x.textContent)).click()")
    pg.wait_for_timeout(1200)
    veic = pg.evaluate("() => [...document.querySelectorAll('#lista-carros .carro b')].map(x=>x.textContent)")
    log("2) passo", pg.evaluate("window.__inicio.passo()"), "· 1o veiculo:", veic[0], "· total", len(veic))

    ok = pg.evaluate("""() => { const b=[...document.querySelectorAll('#lista-carros .carro')].find(x=>/Hayabusa/i.test(x.textContent));
                             if(!b) return false; b.click(); return true; }""")
    log("3) clicou moto:", ok)
    pg.wait_for_url("**/jogo.html*", timeout=15000)
    log("4) url:", pg.url)

    aberto = False
    for i in range(30):
        pg.wait_for_timeout(1000)
        try: e = pg.evaluate(EST)
        except Exception as ex: e = {"erro": str(ex)[:80]}
        if i % 4 == 0 or e.get("aberto"):
            log("   t+%ds" % (i + 1), json.dumps(e, ensure_ascii=False))
        if e.get("aberto"):
            aberto = True
            log("5) MOTO ABERTA em", i + 1, "s")
            break

    if aberto:
        pg.evaluate("window.MOTO4.gas(true)")
        for s in range(5):
            pg.wait_for_timeout(1000)
            log("   gas %ds" % (s + 1), json.dumps(pg.evaluate(EST), ensure_ascii=False))
        pg.evaluate("window.MOTO4.gas(false)")
        pg.screenshot(path="/root/arrancada/_raiz_moto.png", timeout=60000)
        log("6) print salvo")

    open("/root/arrancada/_raiz_log.txt", "w").write("\n".join(OUT))
    b.close()
print("FIM")
