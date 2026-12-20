import json
from playwright.sync_api import sync_playwright
URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
def log(*a): print(" ".join(str(x) for x in a), flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_function("window.MOTO4 && window.MOTO4.estado && window.MOTO4.estado().aberto", timeout=90000)
    pg.wait_for_timeout(2000)
    pg.evaluate("""() => { const b=[...document.querySelectorAll('div[role=button],button')].find(e=>e.textContent.trim()==='COMEÇAR'); if(b) b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""")
    pg.wait_for_timeout(900)
    pg.keyboard.press("2"); pg.wait_for_timeout(600)
    pg.screenshot(path="/root/arrancada/_4_reta.png")
    log("reta:", json.dumps(pg.evaluate("window.MOTO4.cameraWorld()")))
    pg.keyboard.down("w")
    for i in range(6):
        pg.wait_for_timeout(600); pg.keyboard.press("e")
    pg.keyboard.down("a"); pg.wait_for_timeout(1700)
    pg.screenshot(path="/root/arrancada/_4_curva.png")
    log("curva W:", json.dumps(pg.evaluate("window.MOTO4.cameraWorld()")))
    log("curva CAMS:", json.dumps(pg.evaluate("""() => { const c = window.MOTO.cam(0.016, 0);
        const bw = new (window.THREE ? window.THREE.Vector3 : Object)();
        return { p: [c.p.x, c.p.y, c.p.z].map(v=>+v.toFixed(2)), t: [c.t.x, c.t.y, c.t.z].map(v=>+v.toFixed(2)), fwd: c.fwd }; }""")))
    pg.keyboard.up("a"); pg.keyboard.up("w")
    br.close()
print("FIM")
