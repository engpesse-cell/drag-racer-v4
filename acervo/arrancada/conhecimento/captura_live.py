import json, os
from playwright.sync_api import sync_playwright
OUT="/root/arrancada/conhecimento/portao15"
r={}; errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)[:250]))
    pg.goto("https://bancada.listerfy.com.br/",wait_until="load",timeout=45000)
    pg.wait_for_timeout(6000)
    # boot: 3D scene atras do hub?
    pg.screenshot(path=f"{OUT}/20-boot.png",timeout=120000,animations="disabled")

    # ENTRAR -> GARAGEM (clique real)
    def clica_menu(rot):
        sel=pg.evaluate("""(rot)=>{var l=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
            var up=rot.toUpperCase();var e=l.find(function(b){return (b.innerText||'').toUpperCase().indexOf(up)===0});
            if(!e)return null;var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""",rot)
        if not sel: return False
        pg.mouse.click(sel["x"],sel["y"]); pg.wait_for_timeout(2000); return True
    e=pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");var rc=b.getBoundingClientRect();
        return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}})()""")
    pg.mouse.click(e["x"],e["y"]); pg.wait_for_timeout(1500)
    r["entrou"]=pg.evaluate("HUB.atual()")
    ok=clica_menu("GARAGEM"); pg.wait_for_timeout(4000)
    r["garagem"]=pg.evaluate("""(()=>{var g=document.getElementById('garagem');
        return {clicou:true,on:g.classList.contains('on'),hubOn:document.getElementById('hub').classList.contains('on'),
        estado:(__jogo?__jogo.estado().estado:null),texto:(g.innerText||'').replace(/\\n/g,' / ').slice(0,150)}})()""")
    pg.screenshot(path=f"{OUT}/21-garagem-live.png",timeout=120000,animations="disabled")

    # entrar na corrida pelo botao da garagem (CORRER) ou API do jogo
    botoes=pg.evaluate("""Array.from(document.querySelectorAll('#garagem button')).map(b=>(b.innerText||'').replace(/\\n/g,' | ').trim())""")
    r["botoes_garagem"]=botoes
    alvo=pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll('#garagem button'));
        var e=l.find(function(b){var t=(b.innerText||'').toUpperCase();return t.indexOf('CORRER')>=0||t.indexOf('LARGAR')>=0||t.indexOf('PISTA')>=0});
        if(!e)return null;var rc=e.getBoundingClientRect();return {txt:e.innerText.replace(/\\n/g,' | '),x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    r["botao_corrida"]=alvo
    if alvo:
        pg.mouse.click(alvo["x"],alvo["y"]); pg.wait_for_timeout(4000)
    r["pos_corrida"]=pg.evaluate("""(()=>{var e=(window.__jogo?__jogo.estado():null);
        return {estado:e?e.estado:null,camera:e?e.camera:null,dist:e?e.dist:null,
        hudOn:document.getElementById('hud').classList.contains('on'),
        garagemOn:document.getElementById('garagem').classList.contains('on'),
        hubOn:document.getElementById('hub').classList.contains('on')}})()""")
    pg.screenshot(path=f"{OUT}/22-corrida-live.png",timeout=120000,animations="disabled")
    r["pageerrors"]=errs
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
