import json, sys, time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?carro=busa&pista=rota66&modo=livre&auto=1"
ENGINE = sys.argv[1] if len(sys.argv) > 1 else "webkit"

SEM_GEN = """() => window.MOTO4 && window.MOTO4.somGenerico ? window.MOTO4.somGenerico() : {erro:'sem api'}"""

with sync_playwright() as p:
    b = getattr(p, ENGINE).launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:150]))
    pg.goto(URL, wait_until="load", timeout=60000)
    pg.wait_for_selector("#motoBtn", timeout=45000)
    pg.eval_on_selector("#motoBtn", "e => e.click()")
    time.sleep(1.2)
    pg.evaluate("""() => {
      var ds = [...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim() === 'COMEÇAR' && d.offsetParent !== null; });
      if (ds.length) { ds[0].dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); ds[0].click(); }
      return ds.length;
    }""")
    time.sleep(3.0)

    print("1) ESTADO NATURAL:", json.dumps(pg.evaluate(SEM_GEN)))

    # ---- PROVA DO SOM GENÉRICO: força o sintetizado e mede o RMS medido no analisador
    on = pg.evaluate("() => window.MOTO4.ligaGenericoAgora()")
    print("2) ligaGenericoAgora ->", on)
    time.sleep(1.5)
    a = pg.evaluate(SEM_GEN)
    print("3) GENERICO EM LENTA:", json.dumps(a))
    pg.evaluate("() => { if (window.MOTO4.gas) window.MOTO4.gas(true); }")
    time.sleep(1.5)
    bb = pg.evaluate(SEM_GEN)
    print("4) GENERICO COM GAS:", json.dumps(bb))
    pg.evaluate("() => { if (window.MOTO4.gas) window.MOTO4.gas(false); }")

    # ---- UI: CAM alcançável, pedais escondidos no mouse
    print("5) CAM:", json.dumps(pg.evaluate("""() => {
      var c = [...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim() === 'CAM'; });
      if (!c.length) return {achou:false};
      var e = c[0], r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      var topo = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
      return {achou:true, disp:cs.display, z:cs.zIndex, x:Math.round(r.x), y:Math.round(r.y),
              w:Math.round(r.width), h:Math.round(r.height),
              topoNoPonto: topo ? (topo.textContent||'').trim().slice(0,24) : null,
              topoEhCam: topo === e};
    }""")))
    print("6) PEDAIS:", json.dumps(pg.evaluate("""() => {
      var ps = [...document.querySelectorAll('div')].filter(function(d){
        var t=(d.textContent||'').trim(); return t==='GAS'||t==='FREIO'; });
      return ps.map(function(d){ return {t:d.textContent.trim(), disp:getComputedStyle(d).display}; });
    }""")))

    # ---- clicar no CAM deve abrir o menu de 4 planos
    pg.evaluate("""() => {
      var c = [...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim() === 'CAM'; });
      if (c.length) c[0].dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
    }""")
    time.sleep(0.6)
    print("7) MENU CAM:", json.dumps(pg.evaluate("""() => {
      var alvos = ['PILOTO','PERSEGUICAO','LATERAL','DRONE'];
      var v = alvos.filter(function(t){
        return [...document.querySelectorAll('div')].some(function(d){
          return d.textContent.trim() === t && d.offsetParent !== null; }); });
      return {visiveis: v, n: v.length};
    }""")))

    pg.screenshot(path="/root/arrancada/_prova_generico_%s.png" % ENGINE)
    print("8) console recente:")
    for l in logs[-6:]:
        print("   ", l)
    b.close()
