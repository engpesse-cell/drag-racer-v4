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

    # som: rpm e freq medidos no MESMO instante
    pg.evaluate("() => window.MOTO4.ligaGenericoAgora()")
    pg.evaluate("() => window.MOTO4.gas(true)")
    time.sleep(1.6)
    print("RPM x FREQ:", json.dumps(pg.evaluate("""() => {
      var e = window.MOTO4.estado(), g = window.MOTO4.somGenerico();
      return {rpm: Math.round(e.rpm), freq: Math.round(g.freq*10)/10,
              esperado: Math.round(e.rpm/30*10)/10, rms: Math.round(g.rms*1000)/1000,
              ganho_rpm: g.rms > 0};
    }""")))
    pg.evaluate("() => window.MOTO4.gas(false)")

    # CAM: clicar e ver o menu (itens são span -> textContent 'PILOTO1')
    r = pg.evaluate("""() => { var c=[...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim()==='CAM';})[0]; var b=c.getBoundingClientRect();
        return {x:b.x+b.width/2, y:b.y+b.height/2}; }""")
    pg.mouse.click(r["x"], r["y"])
    time.sleep(0.7)
    print("MENU:", json.dumps(pg.evaluate("""() => {
      var itens = ['PILOTO','PERSEGUICAO','LATERAL','DRONE'].filter(function(t){
        return [...document.querySelectorAll('div')].some(function(d){
          return d.textContent.trim().indexOf(t)===0 && d.offsetParent!==null; }); });
      var cam = window.MOTO4.estado().cam || window.MOTO4.estado().camModo || null;
      return {itens: itens, camAtual: cam};
    }""")))
    pg.screenshot(path="/root/arrancada/_prova_cam_menu.png")
    b.close()
