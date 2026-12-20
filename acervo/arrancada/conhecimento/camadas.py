import json
from playwright.sync_api import sync_playwright
OUT="/root/arrancada/conhecimento/portao15"
r={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.goto("https://bancada.listerfy.com.br/",wait_until="load",timeout=45000); pg.wait_for_timeout(6000)
    e=pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");var rc=b.getBoundingClientRect();return{x:rc.x+rc.width/2,y:rc.y+rc.height/2}})()""")
    pg.mouse.click(e["x"],e["y"]); pg.wait_for_timeout(1000)
    pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(500)
    c=pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
        var e=l.find(b=>(b.innerText||'').toUpperCase().indexOf('GARAGEM')===0);var rc=e.getBoundingClientRect();return{x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(c["x"],c["y"]); pg.wait_for_timeout(4000)
    # diagnostico de camadas na garagem
    r["garagem_camadas"]=pg.evaluate("""(()=>{var g=document.getElementById('garagem');var cv=document.getElementById('pista3d');
        var sg=getComputedStyle(g);var sc=getComputedStyle(cv);
        return {garagemBg:sg.backgroundColor,garagemBgImg:sg.backgroundImage.slice(0,80),garagemZ:sg.zIndex,
        canvasZ:sc.zIndex,canvasDisp:sc.display,canvasVis:sc.visibility,
        canvasAtrasDaGaragem: parseInt(sg.zIndex||0)>parseInt(sc.zIndex||0)}})()""")
    # esconder a garagem para ver se ha carro 3D atras
    pg.evaluate("document.getElementById('garagem').style.visibility='hidden'")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/40-garagem-sem-ui.png",timeout=120000,animations="disabled")
    pg.evaluate("document.getElementById('garagem').style.visibility=''")
    r["estado_garagem"]=pg.evaluate("(__jogo?__jogo.estado().estado:null)")

    # CORRIDA: 3 quadros com gas
    pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll('#garagem button'));
        var e=l.find(b=>(b.innerText||'').indexOf('clique para correr')>=0); if(e) e.scrollIntoView({block:'center'});}""")
    pg.wait_for_timeout(1000)
    a=pg.evaluate("""()=>{var l=Array.from(document.querySelectorAll('#garagem button'));
        var e=l.find(b=>(b.innerText||'').indexOf('clique para correr')>=0);var rc=e.getBoundingClientRect();
        return{x:rc.x+rc.width/2,y:rc.y+rc.height/2}}""")
    pg.mouse.click(a["x"],a["y"]); pg.wait_for_timeout(4000)
    r["q0"]=pg.evaluate("(()=>{var e=__jogo.estado();return{estado:e.estado,cam:e.camera,x:e.carro.x,v:e.carro.v}})()")
    pg.screenshot(path=f"{OUT}/41-corrida-q0.png",timeout=120000,animations="disabled")
    pg.evaluate("__jogo.gas(true)")
    for i,nm in [(1,"42-corrida-q1"),(2,"43-corrida-q2"),(3,"44-corrida-q3")]:
        pg.wait_for_timeout(1500)
        r[f"q{i}"]=pg.evaluate("(()=>{var e=__jogo.estado();return{estado:e.estado,cam:e.camera,x:e.carro.x,v:e.carro.v,marcha:e.carro.marcha,rpm:e.carro.rpm}})()")
        pg.screenshot(path=f"{OUT}/{nm}.png",timeout=120000,animations="disabled")
    pg.evaluate("__jogo.gas(false)")
    # camera capo (1a pessoa)
    try:
        pg.evaluate("__jogo.camera(1)")
        pg.wait_for_timeout(1500)
        r["cam1"]=pg.evaluate("(()=>{var e=__jogo.estado();return{cam:e.camera,v:e.carro.v}})()")
        pg.screenshot(path=f"{OUT}/45-corrida-capo.png",timeout=120000,animations="disabled")
    except Exception as ex: r["cam1_erro"]=str(ex)[:100]
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
