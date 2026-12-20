import json, os
from playwright.sync_api import sync_playwright
URL="https://bancada.listerfy.com.br/"; OUT="/root/arrancada/conhecimento/portao15"
os.makedirs(OUT,exist_ok=True)
r={}; errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)[:300]))
    pg.goto(URL,wait_until="load",timeout=45000); pg.wait_for_timeout(4500)

    def clica(rotulo):
        box=pg.evaluate("""(rot)=>{var lista=Array.from(document.querySelectorAll("#hub [data-tela='menu'] button"));
            var up=rot.toUpperCase(); var e=lista.find(function(b){return (b.innerText||'').toUpperCase().indexOf(up)===0;});
            if(!e)return null; var rc=e.getBoundingClientRect();
            return {x:rc.x+rc.width/2,y:rc.y+rc.height/2,w:Math.round(rc.width),txt:(e.innerText||'').replace(/\\n/g,' | ')}}""",rotulo)
        if not box: return {"erro":"botao nao achado","rotulo":rotulo}
        pg.mouse.click(box["x"],box["y"]); pg.wait_for_timeout(1600); return box

    # ENTRAR
    e=pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");var rc=b.getBoundingClientRect();
        return {x:rc.x+rc.width/2,y:rc.y+rc.height/2,txt:(b.innerText||'').replace(/\\n/g,' | ')}})()""")
    pg.mouse.click(e["x"],e["y"]); pg.wait_for_timeout(1500)
    r["entrar"]={"bt":e["txt"],"tela":pg.evaluate("HUB.atual()")}

    def ler(nome,tipo):
        if tipo=="hub":
            return pg.evaluate("""(n)=>{var t=document.querySelector('#hub [data-tela="'+n+'"]');if(!t)return{existe:false};
                var rc=t.getBoundingClientRect();var s=getComputedStyle(t);
                return {existe:true,on:t.classList.contains('on'),w:Math.round(rc.width),h:Math.round(rc.height),
                vis:s.visibility,op:+s.opacity,texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,180)}}""",nome)
        return pg.evaluate("""(n)=>{var g=document.getElementById(n);if(!g)return{existe:false};
            var rc=g.getBoundingClientRect();return {existe:true,on:g.classList.contains('on'),
            w:Math.round(rc.width),h:Math.round(rc.height),texto:(g.innerText||'').replace(/\\n/g,' / ').slice(0,180)}}""",nome)

    fluxo={}
    for rotulo,alvo,tipo in [("GARAGEM","garagem","g"),("DINAM","dino","hub"),("LOJA","loja","hub"),
                             ("PISTA","pre","hub"),("RANKING","ranking","hub"),("PERFIL","perfil","hub")]:
        pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(600)
        c=clica(rotulo)
        st=ler(alvo,tipo); st["clique"]=c.get("txt") if isinstance(c,dict) else c
        st["hub_atual"]=pg.evaluate("HUB.atual()")
        fluxo[alvo]=st
        if alvo=="garagem":
            pg.wait_for_timeout(2500)
            r["garagem_texto"]=pg.evaluate("(document.getElementById('garagem').innerText||'').replace(/\\n/g,' / ').slice(0,200)")
            try:
                pg.screenshot(path=f"{OUT}/02-garagem.png",timeout=120000,animations="disabled")
                r["shot_garagem"]="ok"
            except Exception as ex: r["shot_garagem"]="falhou: "+str(ex)[:80]
    r["fluxo"]=fluxo

    # menu screenshot (volta pro hub)
    pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(1200)
    try:
        pg.screenshot(path=f"{OUT}/01-menu.png",timeout=120000,animations="disabled"); r["shot_menu"]="ok"
    except Exception as ex: r["shot_menu"]="falhou: "+str(ex)[:80]

    # RESULTADO
    try:
        pg.evaluate("""HUD.resultado({reacao:0.214,tempo:9.83,vel:268,vitoria:true,dist:402,
            splits:[{d:60,t:1.9},{d:201,t:4.6},{d:402,t:9.83}]})""")
        pg.wait_for_timeout(1500)
        r["resultado"]=pg.evaluate("""(()=>{var t=document.getElementById('res');var rc=t.getBoundingClientRect();
            var s=getComputedStyle(t);return {existe:true,on:t.classList.contains('on'),vis:s.visibility,op:+s.opacity,
            w:Math.round(rc.width),h:Math.round(rc.height),texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,180)}})()""")
    except Exception as ex: r["resultado"]={"erro":str(ex)[:150]}

    # CORRIDA
    pg.evaluate("if(window.__jogo&&__jogo.garagem)__jogo.garagem()"); pg.wait_for_timeout(1200)
    pg.evaluate("window.__jogo.escolhe(window.__jogo.sistemas().carro)"); pg.wait_for_timeout(4000)
    r["corrida"]=pg.evaluate("""(()=>{var e=window.__jogo.estado();var h=document.getElementById('hud');
        return {estado:e.estado,camera:e.camera,dist:e.dist,carro:e.carro,hudOn:h.classList.contains('on'),fps:e.fps}})()""")
    try:
        pg.screenshot(path=f"{OUT}/03-corrida.png",timeout=120000,animations="disabled"); r["shot_corrida"]="ok"
    except Exception as ex: r["shot_corrida"]="falhou: "+str(ex)[:80]

    r["pageerrors"]=errs
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
