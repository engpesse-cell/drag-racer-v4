import json
from playwright.sync_api import sync_playwright

OUT = "/root/arrancada/conhecimento/estado18"
r = {"som": [], "est": [], "cliques": []}
errs = []

def centro(pg, js_sel):
    return pg.evaluate("""function(s){var e=document.querySelector(s);if(!e)return null;
        var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2,txt:(e.innerText||'').replace(/\\n/g,' ').slice(0,40)}}""", js_sel)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(9000)
    # 1) ENTRAR com clique REAL (gesto confiável -> libera AudioContext)
    t = centro(pg, "#hub [data-tela='login'] button.hb-bt")
    r["cliques"].append(t)
    pg.mouse.click(t["x"], t["y"]); pg.wait_for_timeout(2500)
    r["apos_entrar"] = pg.evaluate("function(){try{return HUB.atual()}catch(e){return String(e)}}")
    # 2) PISTA pelo menu (botão real)
    t2 = pg.evaluate("""function(){var l=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
        var e=l.find(function(b){return (b.innerText||'').toUpperCase().indexOf('PISTA')===0});
        if(!e)return null;var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    r["cliques"].append(t2)
    if t2:
        pg.mouse.click(t2["x"], t2["y"]); pg.wait_for_timeout(3000)
    # 3) LARGAR real
    t3 = centro(pg, "#hub [data-tela='pre'] button.hb-largar")
    r["cliques"].append(t3)
    if t3:
        pg.mouse.click(t3["x"], t3["y"]); pg.wait_for_timeout(5000)
    pg.screenshot(path=f"{OUT}/c0-largada.png", timeout=60000)
    pg.mouse.move(720, 450)
    pg.keyboard.down("ArrowUp")
    for i in range(12):
        pg.wait_for_timeout(800)
        r["som"].append(pg.evaluate("function(){try{return window.Som?Som.estado():'sem Som'}catch(e){return 'ERRO '+e}}"))
        r["est"].append(pg.evaluate("function(){try{return window.Jogo&&Jogo.estado?Jogo.estado():'sem Jogo.estado'}catch(e){return 'ERRO '+e}}"))
    pg.keyboard.up("ArrowUp")
    pg.screenshot(path=f"{OUT}/c1-corrida.png", timeout=60000)
    r["pageerrors"] = errs
    b.close()
print(json.dumps(r, ensure_ascii=False, indent=1)[:7000])
