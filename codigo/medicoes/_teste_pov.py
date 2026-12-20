import json, time
from playwright.sync_api import sync_playwright

out = []
def log(tag, d):
    out.append(tag + " " + json.dumps(d, ensure_ascii=False)); print(out[-1], flush=True)

def entra_moto(pg):
    # fluxo do jogador: tela principal -> JOGAR -> escolha carro/moto -> MOTO
    time.sleep(1.5)
    bt = pg.evaluate("""() => {
        var t = [...document.querySelectorAll('button,.hb-bt,[role=button]')];
        return t.map(function(e){ return (e.textContent||'').trim(); }).filter(function(s){ return s.length && s.length < 30; });
    }""")
    log("botoes", bt[:14])
    ok = pg.evaluate("""() => {
        var t = [...document.querySelectorAll('button,.hb-bt,[role=button]')]
          .filter(function(e){ return /^\\s*jogar/i.test((e.textContent||'').trim()); });
        if (!t.length) return false; t[0].click(); return true;
    }""")
    log("clicou_jogar", ok)
    time.sleep(0.8)
    telas = pg.evaluate("""() => [...document.querySelectorAll('.hb-tela')].map(function(e){
        var r = e.getBoundingClientRect();
        return { tela: e.getAttribute('data-tela'), w: Math.round(r.width), vis: getComputedStyle(e).display }; })""")
    log("telas", telas)
    ok2 = pg.evaluate("""() => {
        var b = [...document.querySelectorAll('.hb-tela[data-tela="jogar"] .hb-bt')]
          .filter(function(e){ return (e.textContent||'').toUpperCase().indexOf('MOTO') >= 0; })[0];
        if (!b) return false; b.click(); return true;
    }""")
    log("clicou_moto", ok2)
    for i in range(16):
        time.sleep(1.5)
        if pg.evaluate("() => !!window.__MOTO_ATIVO"): 
            log("moto_ativa_em_s", round(1.5*(i+1),1)); return True
    log("moto_ativa", False); return False

with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    ok = entra_moto(pg)
    time.sleep(1.0); pg.mouse.click(720, 450); time.sleep(0.5)
    log("pov_inicial", pg.evaluate("() => window.MOTO.pov()"))
    for i in range(5): pg.keyboard.press("]"); time.sleep(0.05)
    for i in range(3): pg.keyboard.press(";"); time.sleep(0.05)
    for i in range(2): pg.keyboard.press("."); time.sleep(0.05)
    time.sleep(0.3)
    log("pov_depois", pg.evaluate("() => window.MOTO.pov()"))
    log("tip_visivel", pg.evaluate("() => { var d=document.getElementById('motoPovTip'); return d? d.textContent : null; }"))
    pg.keyboard.down("w"); time.sleep(2.5)
    pg.screenshot(path="/root/arrancada/_prova_pov.png")
    pg.keyboard.up("w")
    cam = pg.evaluate("() => { var c = window.MOTO.cam(0.016, 1); return { x:+c.p.x.toFixed(3), y:+c.p.y.toFixed(3), fov:+c.fov.toFixed(1) }; }")
    log("cam", cam)
    # persistencia: recarrega e volta a moto
    pg.goto("https://bancada.listerfy.com.br/jogo.html", wait_until="load", timeout=60000)
    entra_moto(pg); time.sleep(0.8)
    log("pov_apos_reload", pg.evaluate("() => window.MOTO.pov()"))
    with open("/root/arrancada/_pov.txt", "w") as f:
        f.write("\n".join(out) + "\n")
    b.close()
