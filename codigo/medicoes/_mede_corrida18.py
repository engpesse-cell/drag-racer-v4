import json, time
from playwright.sync_api import sync_playwright

OUT = "/root/arrancada/conhecimento/estado18"
r = {"som": [], "jogo": [], "eventos": []}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                "--autoplay-policy=no-user-gesture-required",
                                "--use-fake-device-for-media-stream"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(8000)
    pg.evaluate("""function(){var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");if(b)b.click();}""")
    pg.wait_for_timeout(1500)
    r["som_mod"] = pg.evaluate("function(){return {Som:typeof window.Som, Jogo:typeof window.Jogo, HUD:typeof window.HUD, keys:(window.Jogo?Object.keys(window.Jogo).slice(0,25):null)}}")
    pg.evaluate("function(){HUB.abre('pre')}")
    pg.wait_for_timeout(1500)
    r["pre"] = pg.evaluate("function(){try{return HUB.pre()}catch(e){return String(e)}}")
    pg.evaluate("function(){HUB.largar()}")
    pg.wait_for_timeout(4000)
    pg.screenshot(path=f"{OUT}/r0-largada.png", timeout=60000)
    try:
        pg.keyboard.down("w")
    except Exception as ex:
        r["tecla"] = str(ex)[:120]
    for i in range(10):
        pg.wait_for_timeout(900)
        s = pg.evaluate("function(){try{return window.Som?Som.estado():'sem Som'}catch(e){return 'ERRO '+e}}")
        j = pg.evaluate("""function(){try{if(!window.Jogo)return 'sem Jogo';
            var o={};for(var k in window.Jogo){if(typeof window.Jogo[k]!=='function')o[k]=window.Jogo[k];}
            if(window.Jogo.estado)o.est=window.Jogo.estado();
            return o}catch(e){return 'ERRO '+e}}""")
        r["som"].append(s)
        r["jogo"].append(j)
    pg.keyboard.up("w")
    pg.screenshot(path=f"{OUT}/r1-corrida.png", timeout=60000)
    r["pageerrors"] = errs
    b.close()
print(json.dumps(r, ensure_ascii=False, indent=1)[:9000])
