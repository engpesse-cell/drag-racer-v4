import json, time
from playwright.sync_api import sync_playwright

out = []
def log(tag, d):
    out.append(tag + " " + json.dumps(d, ensure_ascii=False)); print(out[-1], flush=True)

JS_BT = """() => [...document.querySelectorAll('button,.hb-bt,[role=button],a')]
  .map(function(e){ var r=e.getBoundingClientRect();
    return { t:(e.textContent||'').trim().slice(0,28), w:Math.round(r.width), h:Math.round(r.height),
             vis: r.width>0 && getComputedStyle(e).display!=='none' }; })
  .filter(function(o){ return o.t && o.w>0; })"""

def clica(pg, texto):
    return pg.evaluate("""(txt) => {
        var t = [...document.querySelectorAll('button,.hb-bt,[role=button],a')].filter(function(e){
          var s=(e.textContent||'').trim().toUpperCase(); var r=e.getBoundingClientRect();
          return r.width>0 && getComputedStyle(e).display!=='none' && s.indexOf(txt)===0; });
        if (!t.length) return false; t[0].click(); return true; }""", texto)

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(2.0)
    log("tela1_botoes", pg.evaluate(JS_BT))
    log("clique_entrar", clica(pg, "ENTRAR"))
    time.sleep(1.2)
    log("tela2_botoes", pg.evaluate(JS_BT)[:12])
    log("clique_jogar", clica(pg, "JOGAR"))
    time.sleep(1.0)
    log("telas_visiveis", pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].filter(function(e){
        return getComputedStyle(e).display!=='none' && e.getBoundingClientRect().width>0; })
        .map(function(e){ return e.getAttribute('data-tela'); })"""))
    log("botoes_modo", pg.evaluate("""() => [...document.querySelectorAll('.hb-tela[data-tela="jogar"] .hb-bt')]
        .map(function(e){ return (e.textContent||'').trim(); })"""))
    log("clique_moto", clica(pg, "MOTO"))
    ativo = False
    for i in range(16):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): log("moto_ativa_em_s", round(1.5*(i+1),1)); ativo=True; break
    if not ativo: log("moto_ativa", False)
    time.sleep(0.8); pg.mouse.click(720, 450); time.sleep(0.5)
    log("pov_inicial", pg.evaluate("() => window.MOTO.pov()"))
    for i in range(5): pg.keyboard.press("]"); time.sleep(0.05)
    for i in range(3): pg.keyboard.press(";"); time.sleep(0.05)
    for i in range(2): pg.keyboard.press("."); time.sleep(0.05)
    time.sleep(0.3)
    log("pov_depois", pg.evaluate("() => window.MOTO.pov()"))
    log("tip", pg.evaluate("() => { var d=document.getElementById('motoPovTip'); return d? d.textContent : null; }"))
    pg.keyboard.down("w"); time.sleep(3.0)
    pg.screenshot(path="/root/arrancada/_prova_pov.png")
    pg.keyboard.up("w")
    log("ls", pg.evaluate("() => localStorage.getItem('moto_pov')"))
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    time.sleep(2.0); clica(pg, "ENTRAR"); time.sleep(1.2); clica(pg, "JOGAR"); time.sleep(1.0)
    clica(pg, "MOTO")
    for i in range(16):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): break
    time.sleep(0.6)
    log("pov_apos_reload", pg.evaluate("() => window.MOTO.pov()"))
    with open("/root/arrancada/_pov.txt", "w") as f:
        f.write("\n".join(out) + "\n")
    b.close()
