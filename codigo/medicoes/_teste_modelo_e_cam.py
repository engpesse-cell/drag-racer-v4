import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
OUT = []
def log(*a):
    s = " ".join(str(x) for x in a); print(s, flush=True); OUT.append(s)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("console", lambda m: OUT.append("LOG " + m.text) if m.type in ("error",) else None)
    pg.goto(URL, wait_until="domcontentloaded", timeout=30000)
    for i in range(40):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.MOTO4 && window.MOTO4.estado().aberto)"): break
    pg.evaluate("""() => { const b=[...document.querySelectorAll('div,button')]
        .find(x=>/^COME\\u00c7AR$/i.test(x.textContent.trim()) && x.getBoundingClientRect().width>40);
        if(b) b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""")
    pg.wait_for_timeout(1200)

    # modelo unico: quantos filhos visiveis o corpo tem e quantas malhas do GLB
    log("modelo:", json.dumps(pg.evaluate("""() => {
        const r = (window.MOTO && window.MOTO.rodaInfo) ? window.MOTO.rodaInfo() : null;
        return { roda: r, };}"""), ensure_ascii=False))

    # POV parado: cabeca alta
    pg.keyboard.press("1"); pg.wait_for_timeout(500)
    log("POV parado:", json.dumps(pg.evaluate("() => window.MOTO4.camInfo()"), ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_2_modelo_unico.png", timeout=60000)

    # acelera em 1a ate o corte e troca: prova cabeca baixando + fov + rolagem em curva
    pg.evaluate("() => window.MOTO4.gas(true)")
    for i in range(12):
        pg.wait_for_timeout(700)
        pg.keyboard.press("e")
    st = pg.evaluate("() => ({e: window.MOTO4.estado(), c: window.MOTO4.camInfo()})")
    log("alta:", json.dumps(st, ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_2_alta_pov.png", timeout=60000)

    # curva: inclina e mede rolagem x inclinacao
    pg.keyboard.down("a"); pg.wait_for_timeout(1600)
    cur = pg.evaluate("() => ({e: window.MOTO4.estado(), c: window.MOTO4.camInfo(), r: (window.MOTO && window.MOTO.rodaInfo) ? window.MOTO.rodaInfo() : null})")
    log("curva:", json.dumps(cur, ensure_ascii=False))
    pg.screenshot(path="/root/arrancada/_2_curva_pov.png", timeout=60000)
    pg.keyboard.up("a")
    pg.keyboard.press("2"); pg.wait_for_timeout(700)
    pg.screenshot(path="/root/arrancada/_2_perseguicao.png", timeout=60000)

    open("/root/arrancada/_2_log.txt", "w").write("\n".join(OUT))
    b.close()
print("FIM")
