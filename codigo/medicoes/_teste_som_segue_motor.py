import json, time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?carro=busa&pista=rota66&modo=livre&auto=1"

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="load", timeout=60000)
    pg.wait_for_selector("#motoBtn", timeout=45000)
    pg.eval_on_selector("#motoBtn", "e => e.click()")
    time.sleep(1.2)
    pg.evaluate("""() => { var d=[...document.querySelectorAll('div')].filter(function(x){
        return x.textContent.trim()==='COMEÇAR' && x.offsetParent!==null;});
        if(d.length){ d[0].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); d[0].click(); } }""")
    time.sleep(2.5)
    pg.evaluate("() => window.MOTO4.ligaGenericoAgora()")
    time.sleep(0.8)

    # 1) o som segue o motor? roda a fisica com gas e compara rpm x freq
    e = pg.evaluate("() => window.MOTO4.simula(4, true)")
    time.sleep(0.5)
    g = pg.evaluate("() => window.MOTO4.somGenerico()")
    print("FISICA:", json.dumps({k: e.get(k) for k in ('rpm','v','kmh','marcha','dist') if k in e}))
    print("SOM   :", json.dumps(g), "| freq*30 =", round(g['freq']*30, 1))

    # 2) CAM por clique real de mouse
    r = pg.evaluate("""() => { var c=[...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim()==='CAM';})[0]; var b=c.getBoundingClientRect();
        return {x:b.x+b.width/2, y:b.y+b.height/2}; }""")
    pg.mouse.click(r["x"], r["y"])
    time.sleep(0.7)
    menu = pg.evaluate("""() => ['PILOTO','PERSEGUICAO','LATERAL','DRONE'].filter(function(t){
        return [...document.querySelectorAll('div')].some(function(d){
          return d.textContent.trim()===t && d.offsetParent!==null; }); })""")
    print("MENU CAM apos clique real:", json.dumps(menu))
    # 3) troca de plano funciona?
    if menu:
        pg.evaluate("""() => { var d=[...document.querySelectorAll('div')].filter(function(x){
            return x.textContent.trim()==='LATERAL';})[0]; d.click(); }""")
        time.sleep(0.5)
        print("PLANO ATUAL:", pg.evaluate("() => (window.MOTO4.estado && window.MOTO4.estado().cam) || null"))
    pg.screenshot(path="/root/arrancada/_prova_cam_menu.png")
    b.close()
