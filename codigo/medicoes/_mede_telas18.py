import json
from playwright.sync_api import sync_playwright

OUT = "/root/arrancada/conhecimento/estado18"
r = {}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(7000)
    pg.evaluate("""function(){var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");if(b)b.click();}""")
    pg.wait_for_timeout(2000)

    def snap(nome, chamada):
        try:
            pg.evaluate(chamada)
        except Exception as ex:
            r[nome] = {"erro": str(ex)[:200]}
            return
        pg.wait_for_timeout(2200)
        info = pg.evaluate("""function(){ var h=document.getElementById('hub');
            var on=Array.from(document.querySelectorAll('#hub .hb-tela')).filter(function(t){return t.classList.contains('on')});
            var g=document.getElementById('garagem');
            return {hubOn:h?h.classList.contains('on'):null,
                    telaOn:on.map(function(t){return t.getAttribute('data-tela')}),
                    garagemOn:g?g.classList.contains('on'):null,
                    texto:(on[0]?on[0].innerText:'').replace(/\\n+/g,' | ').slice(0,700)}; }()""")
        info["atual"] = pg.evaluate("function(){try{return HUB.atual()}catch(e){return String(e)}}")
        r[nome] = info
        try:
            pg.screenshot(path=f"{OUT}/{nome}.png", timeout=60000)
        except Exception as ex:
            info["shot"] = str(ex)[:100]

    snap("s-menu", "function(){HUB.abre('menu')}")
    snap("s-garagem", "function(){HUB.garagem()}")
    snap("s-pre", "function(){HUB.pre()}")
    snap("s-dino", "function(){HUB.abre('dino')}")
    snap("s-loja", "function(){HUB.abre('loja')}")
    snap("s-ranking", "function(){HUB.abre('ranking')}")
    snap("s-perfil", "function(){HUB.abre('perfil')}")
    r["pageerrors"] = errs
    b.close()
print(json.dumps(r, ensure_ascii=False, indent=1))
