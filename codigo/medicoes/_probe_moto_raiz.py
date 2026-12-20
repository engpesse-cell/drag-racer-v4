import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
MSGS = []
OUT = []

def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    OUT.append(s)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: MSGS.append(m.type + ": " + m.text))
    pg.on("pageerror", lambda e: MSGS.append("PAGEERROR: " + str(e)[:300]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)

    S = """() => ({
        t: Math.round(performance.now()),
        THREE: !!window.THREE,
        Jogo: typeof window.Jogo,
        carrega: !!(window.Jogo && window.Jogo.carrega),
        MOTO: !!window.MOTO,
        MOTO4: !!window.MOTO4,
        fluxo: !!window.__fluxoMoto,
        est: (window.MOTO4 && window.MOTO4.estado) ? (()=>{const e=window.MOTO4.estado();return {ativo:e.ativo, kmh:+(e.kmh||0).toFixed(1), rpm:Math.round(e.rpm||0)}})() : null,
        info: (()=>{const d=[...document.querySelectorAll('div')].find(x=>/3d|carregando/i.test(x.textContent||'') && x.children.length===0);return d?(d.textContent||'').slice(0,60):null})()
    })"""
    for i in range(24):
        pg.wait_for_timeout(1000)
        try:
            e = pg.evaluate(S)
        except Exception as ex:
            e = {"erro": str(ex)[:100]}
        log(json.dumps(e, ensure_ascii=False))
        if e.get("est") and e["est"].get("ativo"):
            log(">>> MOTO ATIVA")
            break

    log("--- CONSOLE ---")
    for m in MSGS[-25:]:
        log(m[:200])
    open("/root/arrancada/_probe_moto_raiz.txt", "w").write("\n".join(OUT))
    b.close()
print("FIM")
