import json, sys, time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/jogo.html?carro=busa&pista=rota66&modo=livre&auto=1"
ENGINE = sys.argv[1] if len(sys.argv) > 1 else "webkit"

JS = """() => {
  if (!window.MOTO4) return {erro:'MOTO4 nao existe'};
  var g = window.MOTO4.somGenerico ? window.MOTO4.somGenerico() : {erro:'sem somGenerico'};
  var c = window.__ctxAudio;
  g.ctxReal = c ? c.state : null;
  g.sampleRate = c ? c.sampleRate : null;
  return g;
}"""

with sync_playwright() as p:
    motor = getattr(p, ENGINE)
    b = motor.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:160]))
    pg.goto(URL, wait_until="load", timeout=60000)
    pg.wait_for_selector("#motoBtn", timeout=45000)
    print("motoBtn presente:", pg.is_visible("#motoBtn"))
    pg.eval_on_selector("#motoBtn", "e => e.click()")
    time.sleep(1.2)
    # tela "MODO MOTO · SUZUKI HAYABUSA" -> COMEÇAR (é o gesto que libera o AudioContext)
    clicou = pg.evaluate("""() => {
      var ds = [...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim() === 'COMEÇAR' && d.offsetParent !== null; });
      if (!ds.length) return false;
      ds[0].dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
      ds[0].click();
      return true;
    }""")
    print("clicou COMEÇAR:", clicou)
    time.sleep(2.0)
    pg.screenshot(path="/root/arrancada/_prova_generico_1.png")
    for i in range(4):
        time.sleep(2.0)
        print(i, json.dumps(pg.evaluate(JS)))
    pg.screenshot(path="/root/arrancada/_prova_generico_2.png")
    # o botão CAM ficou acessível? (sobreposição SAIR DA MOTO x CAM)
    print("CAM:", json.dumps(pg.evaluate("""() => {
      var b = [...document.querySelectorAll('div')].filter(function(d){
        return d.textContent.trim() === 'CAM' && d.offsetParent !== null; });
      if (!b.length) return {achou:false};
      var r = b[0].getBoundingClientRect();
      var topo = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
      return {achou:true, x:Math.round(r.x), y:Math.round(r.y),
              topo: topo ? (topo.textContent||'').trim().slice(0,20) : null};
    }""")))
    print("--- console (10) ---")
    for l in logs[-10:]:
        print(l)
    b.close()
