import json, os
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
OUT = "/root/arrancada/conhecimento/portao15"
os.makedirs(OUT, exist_ok=True)

r = {}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1440,"height":900})
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.goto(URL, wait_until="load", timeout=45000)
    pg.wait_for_timeout(4000)

    r["telas_no_dom"] = pg.evaluate("Array.from(document.querySelectorAll('#hub [data-tela]')).map(e=>e.getAttribute('data-tela'))")
    r["tela_aberta_boot"] = pg.evaluate("window.HUB?HUB.atual():null")
    pg.screenshot(path=f"{OUT}/00-boot.png")

    # clicar ENTRAR de verdade
    pg.locator("#hub button:has-text('ENTRAR')").first.click(timeout=8000)
    pg.wait_for_timeout(1200)
    r["tela_apos_entrar"] = pg.evaluate("HUB.atual()")
    r["botoes_menu"] = pg.evaluate("""(()=>{var t=document.querySelector('#hub [data-tela="menu"]');
        return Array.from(t.querySelectorAll('button')).map(b=>b.innerText.replace(/\\n/g,' | ').trim())})()""")
    r["menu_visivel"] = pg.evaluate("""(()=>{var t=document.querySelector('#hub [data-tela="menu"]');var h=document.getElementById('hub');
        var rc=t.getBoundingClientRect();return {on:t.classList.contains('on'),hubOn:h.classList.contains('on'),
        w:Math.round(rc.width),h:Math.round(rc.height),texto:t.innerText.slice(0,200)}})()""")
    pg.screenshot(path=f"{OUT}/01-menu.png")

    # percorrer TODAS as telas clicando nos botoes do menu (fluxo real)
    def estado_tela(nome):
        return pg.evaluate("""(n)=>{var t=document.querySelector('#hub [data-tela="'+n+'"]');if(!t)return null;
            var rc=t.getBoundingClientRect();var s=getComputedStyle(t);
            return {on:t.classList.contains('on'),w:Math.round(rc.width),h:Math.round(rc.height),
            vis:s.visibility,op:+s.opacity,texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,220),
            imgs:Array.from(t.querySelectorAll('img')).map(i=>i.src.split('/').pop()),
            fundo:(function(){var f=t.querySelector('.hb-fundo');return f?getComputedStyle(f).backgroundImage.slice(0,120):null})()}}""", nome)

    fluxo = {}
    for rotulo, alvo in [("Garagem","garagem"),("Dinamômetro","dino"),("Loja & Preparação","loja"),
                          ("Pista","pre"),("Ranking","ranking"),("Perfil","perfil")]:
        pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(300)
        try:
            pg.locator(f'#hub [data-tela="menu"] button:has-text("{rotulo}")').first.click(timeout=6000)
            pg.wait_for_timeout(1800)
        except Exception as e:
            fluxo[alvo] = {"erro": str(e)[:120]}
            continue
        st = estado_tela(alvo)
        # garagem sai do hub -> checar #garagem
        g = pg.evaluate("""(()=>{var g=document.getElementById('garagem');var h=document.getElementById('hub');
            var rc=g.getBoundingClientRect();return {garagemOn:g.classList.contains('on'),hubOn:h.classList.contains('on'),
            w:Math.round(rc.width),h:Math.round(rc.height),texto:(g.innerText||'').replace(/\\n/g,' / ').slice(0,200)}})()""")
        st["fora_do_hub_garagem"] = g
        st["clicou_de"] = rotulo
        fluxo[alvo] = st
        if alvo == "garagem":
            pg.wait_for_timeout(2500)
            pg.screenshot(path=f"{OUT}/02-garagem.png")
            pg.locator("canvas").first.screenshot(path=f"{OUT}/02-garagem-canvas.png")
    r["fluxo"] = fluxo

    # ---- CORRIDA: entra pelo botao do menu do jogo / API
    pg.evaluate("if(window.__jogo && __jogo.garagem) __jogo.garagem();")
    pg.wait_for_timeout(1500)
    corrida = {}
    try:
        pg.evaluate("window.__jogo.escolhe(window.__jogo.sistemas().carro)")
    except Exception as e:
        corrida["escolhe_erro"] = str(e)[:120]
    pg.wait_for_timeout(3000)
    corrida["estado"] = pg.evaluate("""(()=>{try{var e=window.__jogo.estado();return {estado:e.estado,dist:e.dist,camera:e.camera,
        carro:e.carro,vida:(function(){var h=document.getElementById('hud');return h?h.classList.contains('on'):null})()}}catch(x){return {erro:String(x)}}})()""")
    pg.screenshot(path=f"{OUT}/03-corrida.png")
    pg.locator("canvas").first.screenshot(path=f"{OUT}/03-corrida-canvas.png")
    r["corrida"] = corrida

    r["canvas_info"] = pg.evaluate("""(()=>{var c=document.getElementById('pista3d');var rc=c.getBoundingClientRect();
        return {w:c.width,h:c.height,cssW:Math.round(rc.width),cssH:Math.round(rc.height)}})()""")

    r["pageerrors_total"] = errs
    b.close()

print(json.dumps(r, ensure_ascii=False, indent=1))
