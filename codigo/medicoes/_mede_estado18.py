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

    r["telas_dom"] = pg.evaluate("""Array.from(document.querySelectorAll('#hub .hb-tela')).map(function(t){
        return {tela:t.getAttribute('data-tela'), on:t.classList.contains('on'),
                botoes:Array.from(t.querySelectorAll('button')).map(function(b){return (b.innerText||'').replace(/\\n/g,' ').trim()})}})""")
    r["hub_api"] = pg.evaluate("""(()=>{var o={};for(var k in window){if(/^HUB$/.test(k))o[k]=typeof window[k];}
        o.atual=(window.HUB&&HUB.atual)?HUB.atual():null;
        o.fns=(window.HUB?Object.keys(window.HUB):[]);return o})()""")
    # entrar
    pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");if(b)b.click();})()""")
    pg.wait_for_timeout(2500)
    r["apos_login"] = pg.evaluate("window.HUB&&HUB.atual?HUB.atual():'sem HUB'")
    r["menu_botoes"] = pg.evaluate("""Array.from(document.querySelectorAll("#hub [data-tela='menu'] button")).map(function(b){return (b.innerText||'').replace(/\\n/g,' ').trim()})""")

    # navegar por cada tela via HUB.ir se existir
    telas = [t["tela"] for t in r["telas_dom"]]
    r["navegacao"] = {}
    for t in telas:
        ok = pg.evaluate("""(t)=>{try{if(window.HUB&&HUB.ir){HUB.ir(t);return true}}catch(e){return String(e)}return false}""", t)
        pg.wait_for_timeout(1200)
        cur = pg.evaluate("window.HUB&&HUB.atual?HUB.atual():null")
        r["navegacao"][t] = {"ir": ok, "atual": cur}

    # estado de audio + catalogo
    r["som"] = pg.evaluate("""(()=>{try{if(window.Som&&Som.estado)return Som.estado()}catch(e){return String(e)}return 'sem Som.estado'})()""")
    r["catalogo"] = pg.evaluate("""function(){ try { var j = window.__jogo;
        if (!j) return 'sem __jogo';
        var c = (j.catalogo ? j.catalogo() : null);
        if (!c) return 'sem catalogo()';
        return { n: c.length, comCorpo: c.filter(function(x){ return !!(x.carroceria || x.corpo); }).length };
      } catch(e) { return 'ERRO ' + e; } }()""")
    r["screenshots"] = []
    for t in telas:
        pg.evaluate("""(t)=>{try{if(window.HUB&&HUB.ir)HUB.ir(t)}catch(e){}}""", t)
        pg.wait_for_timeout(900)
        fn = f"{OUT}/{t}.png"
        try:
            pg.screenshot(path=fn, timeout=60000)
            r["screenshots"].append(fn)
        except Exception as ex:
            r["screenshots"].append(f"{t}: ERRO {ex}")
    r["pageerrors"] = errs
    b.close()
print(json.dumps(r, ensure_ascii=False, indent=1)[:12000])
