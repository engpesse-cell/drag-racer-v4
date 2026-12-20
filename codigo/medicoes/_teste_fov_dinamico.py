import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
OUT = []
def log(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); OUT.append(s)

EST = """() => { const s = window.MOTO4.estado(); const c = window.MOTO4.camInfo ? window.MOTO4.camInfo() : null;
  return { kmh:+s.kmh.toFixed(1), fov: c?c.fov:null, tunel: c?c.tunel:null, trem: c?c.trem:null, blur: c?c.blur:null, vinheta: c?c.vinheta:null }; }"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    for i in range(40):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.MOTO4 && window.MOTO4.estado().aberto)"): break
    pg.evaluate("""() => { const b=[...document.querySelectorAll('div,button')]
        .find(x=>/^COME\\u00c7AR$/i.test(x.textContent.trim()) && x.getBoundingClientRect().width>40);
        if(b) b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""")
    pg.wait_for_timeout(600)

    log("camInfo existe:", pg.evaluate("() => !!(window.MOTO4.camInfo)"))
    log("slides no painel:", pg.evaluate("() => { const p=[...document.querySelectorAll('input[type=range]')].map(e=>e.id).filter(x=>/^pv/.test(x)); return p; }"))
    pg.keyboard.press("1")
    pg.wait_for_timeout(500)
    log("pov inicial:", json.dumps(pg.evaluate("() => window.MOTO.pov()")))
    log("painel visivel:", pg.evaluate("() => { const e=document.querySelector('#pvdin'); return !!(e && e.offsetParent!==null); }"))

    # avanco e recuo: extremos do slide
    for val in [0.05, 1.30, 0.22]:
        pg.evaluate("""(v) => { const el=document.querySelector('#pvav'); el.value=v;
            el.dispatchEvent(new Event('input',{bubbles:true})); }""", val)
        pg.wait_for_timeout(150)
        log("slide av=", val, "->", json.dumps(pg.evaluate("() => window.MOTO.pov()")),
            "| texto:", pg.evaluate("() => document.querySelector('#pvVav').textContent"))

    # dinamico: 0% e 100%
    pg.evaluate("""() => { const el=document.querySelector('#pvdin'); el.value=100;
        el.dispatchEvent(new Event('input',{bubbles:true})); }""")
    pg.wait_for_timeout(200)
    log("dinamico 100%:", pg.evaluate("() => window.MOTO.pov().din"))

    pg.keyboard.press("2")   # persecucao, ve a moto
    pg.wait_for_timeout(400)
    log("parado (perseguicao):", json.dumps(pg.evaluate(EST)))
    pg.evaluate("window.MOTO4.gas(true)")
    for t in range(6):
        pg.wait_for_timeout(1500)
        log("acelerando %ds:" % (t*1.5+1.5), json.dumps(pg.evaluate(EST)))
    pg.screenshot(path="/root/arrancada/_fov_alta.png", timeout=60000)
    pg.evaluate("window.MOTO4.gas(false)")
    open("/root/arrancada/_fov_log.txt","w").write("\n".join(OUT))
    b.close()
print("FIM")
