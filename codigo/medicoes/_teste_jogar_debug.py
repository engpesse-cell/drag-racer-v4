import json, time
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERROR: " + str(e)[:200]))
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text[:160]))
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(2.0)
    print("login:", pg.evaluate("() => !!document.querySelector('.hb-tela[data-tela=\"login\"]')"))
    pg.evaluate("() => HUB.abre('menu')")
    time.sleep(0.4)
    print("telas depois menu:", pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].map(function(t){
        return [t.getAttribute('data-tela'), getComputedStyle(t).display, t.offsetParent ? 1 : 0]; })"""))
    r = pg.evaluate("""() => { try { HUB.abre('jogar'); return 'ok'; } catch(e) { return 'ERRO: ' + e.message; } }""")
    time.sleep(0.5)
    print("abre jogar ->", r)
    print("telas depois jogar:", pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].map(function(t){
        return [t.getAttribute('data-tela'), getComputedStyle(t).display, t.offsetParent ? 1 : 0]; })"""))
    print("html jogar (300):", pg.evaluate("""() => { var t=document.querySelector('.hb-tela[data-tela=\"jogar\"]');
        return t ? t.innerHTML.replace(/\\s+/g,' ').slice(0,300) : 'SEM TELA'; }"""))
    print("botoes visiveis:", pg.evaluate("""() => [...document.querySelectorAll('.hb-bt')].filter(function(e){
        return e.offsetParent!==null; }).map(function(e){ return e.textContent.trim().slice(0,30); })"""))
    print("--- eventos ---")
    for e in errs[-10:]:
        print("   ", e)
    b.close()
