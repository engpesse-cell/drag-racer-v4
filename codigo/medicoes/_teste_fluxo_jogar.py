import json, time
from playwright.sync_api import sync_playwright

BASE = "https://bancada.listerfy.com.br/jogo.html"

def bt(pg, txt):
    return pg.evaluate("""(t) => {
      var b = [...document.querySelectorAll('.hb-bt, button, div')].filter(function(e){
        return (e.textContent||'').trim().indexOf(t) === 0 && e.offsetParent !== null; });
      if (!b.length) return null;
      var r = b[0].getBoundingClientRect();
      return {x: r.x + r.width/2, y: r.y + r.height/2, txt: b[0].textContent.trim().slice(0,40)};
    }""", txt)

def telas_on(pg):
    return pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].filter(function(t){
        return t.offsetParent !== null || getComputedStyle(t).display !== 'none';
      }).map(function(t){ return t.getAttribute('data-tela'); })""")

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:140]))
    pg.goto(BASE, wait_until="load", timeout=60000)
    time.sleep(2.0)
    print("0) telas:", telas_on(pg))

    # login: nome + ENTRAR
    pg.evaluate("""() => {
      var i = [...document.querySelectorAll('input')].filter(function(e){ return e.offsetParent!==null; });
      if (i.length && !i[0].value) { i[0].focus(); }
    }""")
    e = bt(pg, "ENTRAR")
    print("1) botao ENTRAR:", e)
    if e: pg.mouse.click(e["x"], e["y"])
    time.sleep(1.2)
    print("2) telas apos login:", telas_on(pg))

    j = bt(pg, "Jogar")
    print("3) botao Jogar:", j)
    if j: pg.mouse.click(j["x"], j["y"])
    time.sleep(0.8)
    print("4) telas apos JOGAR:", telas_on(pg))
    print("5) opcoes:", json.dumps([bt(pg, t) for t in ("Carro", "Moto")], ensure_ascii=False))

    c = bt(pg, "Carro")
    if c: pg.mouse.click(c["x"], c["y"])
    time.sleep(0.8)
    print("6) telas apos CARRO:", telas_on(pg))

    # volta e vai de moto
    pg.evaluate("() => window.HUB && HUB.abre('menu')")
    time.sleep(0.5)
    j = bt(pg, "Jogar")
    if j: pg.mouse.click(j["x"], j["y"])
    time.sleep(0.6)
    m = bt(pg, "Moto")
    print("7) botao Moto:", m)
    if m: pg.mouse.click(m["x"], m["y"])
    for i in range(6):
        time.sleep(2.0)
        st = pg.evaluate("""() => ({moto: !!window.__MOTO_ATIVO, m4: !!window.MOTO4,
            canvas: (function(){ var c=document.getElementById('motoCanvas');
              return c ? getComputedStyle(c).display : null; })(),
            hub: (function(){ var h=document.getElementById('hub');
              return h ? getComputedStyle(h).display : null; })()})""")
        print("   ", i, json.dumps(st))
        if st.get("moto"): break
    pg.screenshot(path="/root/arrancada/_prova_fluxo_moto.png")
    print("8) console:")
    for l in logs[-8:]:
        print("   ", l)
    b.close()
