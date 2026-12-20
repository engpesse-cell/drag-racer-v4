import json, time
from playwright.sync_api import sync_playwright

def vis(pg):
    return pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].filter(function(t){
        return getComputedStyle(t).display !== 'none'; }).map(function(t){ return t.getAttribute('data-tela'); })""")

def alvo(pg, txt, escopo=None):
    return pg.evaluate("""([t, esc]) => {
      var raiz = esc ? document.querySelector(esc) : document;
      var b = [...raiz.querySelectorAll('.hb-bt')].filter(function(e){
        return (e.textContent||'').trim().indexOf(t) === 0 && e.offsetParent !== null; });
      if (!b.length) return null;
      var r = b[0].getBoundingClientRect(), x = r.x + r.width/2, y = r.y + r.height/2;
      var topo = document.elementFromPoint(x, y);
      return {x:x, y:y, txt:b[0].textContent.trim().slice(0,30),
              topo: topo ? (topo.className||topo.tagName)+':'+(topo.textContent||'').trim().slice(0,18) : null,
              dentroDoBotao: !!(topo && b[0].contains(topo)) || topo === b[0]};
    }""", [txt, escopo])

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:130]))
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(2.0)
    pg.evaluate("() => HUB.abre('menu')")
    time.sleep(0.4)

    j = alvo(pg, "Jogar", '.hb-tela[data-tela="menu"]')
    print("Jogar:", json.dumps(j, ensure_ascii=False))
    pg.mouse.click(j["x"], j["y"])
    time.sleep(0.6)
    print("telas:", vis(pg))

    if 'jogar' not in vis(pg):
        pg.evaluate("() => HUB.abre('jogar')")
        time.sleep(0.4)
    c = alvo(pg, "Carro", '.hb-tela[data-tela="jogar"]')
    print("Carro:", json.dumps(c, ensure_ascii=False))
    pg.mouse.click(c["x"], c["y"])
    time.sleep(0.6)
    print("telas apos CARRO:", vis(pg))

    pg.evaluate("() => HUB.abre('jogar')")
    time.sleep(0.4)
    m = alvo(pg, "Moto", '.hb-tela[data-tela="jogar"]')
    print("Moto:", json.dumps(m, ensure_ascii=False))
    pg.mouse.click(m["x"], m["y"])
    ok = False
    for i in range(8):
        time.sleep(2.0)
        st = pg.evaluate("""() => ({moto: !!window.__MOTO_ATIVO,
          canvas: (function(){ var c=document.getElementById('motoCanvas'); return c?getComputedStyle(c).display:null; })(),
          hub: (function(){ var h=document.getElementById('hub'); return h?getComputedStyle(h).display:null; })()})""")
        print("   ", i, json.dumps(st))
        if st.get("moto"): ok = True; break
    pg.screenshot(path="/root/arrancada/_prova_fluxo_moto.png")
    print("MOTO ABRIU:", ok)
    print("console:")
    for l in logs[-6:]: print("   ", l)
    b.close()
