import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
OUT = []

def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    OUT.append(s)

VIS = """() => { const el = document.querySelector('#pvalt');
  return !!(el && el.offsetParent !== null); }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    for i in range(40):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.MOTO4 && window.MOTO4.estado().aberto)"):
            log("moto aberta em", (i + 1) * 0.5, "s")
            break

    pg.evaluate("""() => { const b=[...document.querySelectorAll('div,button')]
        .find(x=>/^COME\\u00c7AR$/i.test(x.textContent.trim()) && x.getBoundingClientRect().width>40);
        if(b) b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""")
    pg.wait_for_timeout(600)

    # --- RODA TRASEIRA: prova numerica parado (lean 0)
    log("roda parada:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))

    # --- CAMERA 1a PESSOA + slides
    pg.keyboard.press("1")
    pg.wait_for_timeout(500)
    log("cam 1 · painel visivel:", pg.evaluate(VIS), "· pov:", json.dumps(pg.evaluate("() => window.MOTO.pov()")))
    pg.screenshot(path="/root/arrancada/_pov_slide1.png", timeout=60000)

    for sid, val in [("pvalt", 1.72), ("pvav", 0.62), ("pvfov", 18)]:
        pg.evaluate("""([id,v]) => { const el=document.querySelector('#'+id);
            el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); }""", [sid, val])
        pg.wait_for_timeout(200)
    log("pov com slides:", json.dumps(pg.evaluate("() => window.MOTO.pov()")))
    pg.screenshot(path="/root/arrancada/_pov_slide2.png", timeout=60000)

    # arrastar o slide nao pode acelerar nem esterçar
    log("gas apos arrastar:", pg.evaluate("() => { const e=window.MOTO4.estado(); return +e.kmh.toFixed(1); }"))

    pg.keyboard.press("2")
    pg.wait_for_timeout(400)
    log("cam 2 · painel visivel:", pg.evaluate(VIS))
    log("pov depois de voltar para camera 2:", json.dumps(pg.evaluate("() => window.MOTO.pov()")))

    # --- inclinacao: roda deve manter a MESMA posicao local dentro do corpo
    pg.evaluate("window.MOTO4.gas(true)")
    pg.wait_for_timeout(2600)
    log("roda reta:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    pg.keyboard.down("a")
    pg.wait_for_timeout(2400)
    log("roda inclinada:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_roda_curva.png", timeout=60000)
    pg.keyboard.up("a")
    pg.wait_for_timeout(1500)
    log("roda apos endireitar:", json.dumps(pg.evaluate("() => window.MOTO.rodaInfo()"), ensure_ascii=False))
    pg.evaluate("window.MOTO4.gas(false)")
    pg.wait_for_timeout(800)
    pg.screenshot(path="/root/arrancada/_roda_reta.png", timeout=60000)

    open("/root/arrancada/_slide_log.txt", "w").write("\n".join(OUT))
    b.close()
print("FIM")
