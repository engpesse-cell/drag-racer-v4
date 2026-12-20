import json
from playwright.sync_api import sync_playwright
OUT="/root/arrancada/conhecimento/portao15"
r={}; errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)[:250]))
    pg.goto("https://bancada.listerfy.com.br/",wait_until="load",timeout=45000); pg.wait_for_timeout(6000)
    e=pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");var rc=b.getBoundingClientRect();
        return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}})()""")
    pg.mouse.click(e["x"],e["y"]); pg.wait_for_timeout(1200)
    pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(600)
    c=pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
        var e=l.find(b=>(b.innerText||'').toUpperCase().indexOf('GARAGEM')===0);var rc=e.getBoundingClientRect();
        return {x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(c["x"],c["y"]); pg.wait_for_timeout(4500)
    pg.screenshot(path=f"{OUT}/30-garagem.png",timeout=120000,animations="disabled")
    r["garagem"]=pg.evaluate("""(()=>{var g=document.getElementById('garagem');
        return {on:g.classList.contains('on'),estado:(__jogo?__jogo.estado().estado:null),
        botoes:Array.from(g.querySelectorAll('button')).map(b=>b.innerText.split('\\n')[0]).slice(-6)}})()""")

    # CORRER: pelo botao do carro selecionado (scrollIntoView antes)
    pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll('#garagem button'));
        var e=l.find(b=>(b.innerText||'').indexOf('clique para correr')>=0);
        if(e){e.scrollIntoView({block:'center'});}}""")
    pg.wait_for_timeout(1200)
    alvo=pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll('#garagem button'));
        var e=l.find(b=>(b.innerText||'').indexOf('clique para correr')>=0);if(!e)return null;
        var rc=e.getBoundingClientRect();return {x:rc.x+rc.width/2,y:rc.y+rc.height/2,vis:rc.y>0&&rc.y<900}}""")
    r["alvo_correr"]=alvo
    if alvo and alvo["vis"]:
        pg.mouse.click(alvo["x"],alvo["y"])
    else:
        pg.evaluate("__jogo.escolhe(__jogo.sistemas().carro)")
    pg.wait_for_timeout(5000)
    r["corrida"]=pg.evaluate("""(()=>{var e=__jogo.estado();
        return {estado:e.estado,camera:e.camera,dist:e.dist,v:e.carro?e.carro.v:null,
        hudOn:document.getElementById('hud').classList.contains('on'),
        garagemOn:document.getElementById('garagem').classList.contains('on'),
        hubOn:document.getElementById('hub').classList.contains('on')}})()""")
    pg.screenshot(path=f"{OUT}/31-corrida.png",timeout=120000,animations="disabled")
    # andando
    pg.evaluate("__jogo.gas(true)"); pg.wait_for_timeout(1800); pg.evaluate("__jogo.gas(false)")
    r["andando"]=pg.evaluate("(()=>{var e=__jogo.estado();return {estado:e.estado,dist:e.dist,v:e.carro.v,rpm:e.carro.rpm,fps:e.fps}})()")
    pg.screenshot(path=f"{OUT}/32-corrida-andando.png",timeout=120000,animations="disabled")
    r["pageerrors"]=errs
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
