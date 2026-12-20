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
    r["anim_tela"]=pg.evaluate("(()=>{var t=document.querySelector('#hub [data-tela=\"login\"]');var s=getComputedStyle(t);return {anim:s.animationName,dur:s.animationDuration,it:s.animationIterationCount}})()")
    r["telas_dom"]=pg.evaluate("Array.from(document.querySelectorAll('#hub [data-tela]')).map(e=>e.getAttribute('data-tela'))")
    r["boot_tela"]=pg.evaluate("HUB.atual()")

    def clique(sel=None, rotulo=None, escopo="#hub [data-tela='menu']"):
        box=pg.evaluate("""(a)=>{var lista=Array.from(document.querySelectorAll(a.escopo+' button'));
            var e=null;
            if(a.rotulo){e=lista.find(function(b){return (b.innerText||'').indexOf(a.rotulo)===0})||
                            lista.find(function(b){return (b.innerText||'').indexOf(a.rotulo)>=0});}
            else if(a.sel){e=document.querySelector(a.sel);}
            if(!e)return null;var rc=e.getBoundingClientRect();
            return {x:rc.x+rc.width/2,y:rc.y+rc.height/2,w:Math.round(rc.width),h:Math.round(rc.height),
            txt:(e.innerText||'').replace(/\\n/g,' | ').trim()}}""",{"sel":sel,"rotulo":rotulo,"escopo":escopo})
        if not box or box["w"]==0: return {"erro":"nao encontrado/zero","rotulo":rotulo,"sel":sel}
        pg.mouse.click(box["x"],box["y"]); pg.wait_for_timeout(1400)
        return box

    # 2) ENTRAR
    r["clique_entrar"]=clique("#hub [data-tela='login'] button.hb-bt")
    r["tela_pos_entrar"]=pg.evaluate("HUB.atual()")
    r["menu"]=pg.evaluate("""(()=>{var t=document.querySelector('#hub [data-tela="menu"]');var rc=t.getBoundingClientRect();
        return {on:t.classList.contains('on'),w:Math.round(rc.width),h:Math.round(rc.height),
        botoes:Array.from(t.querySelectorAll('button')).map(b=>(b.innerText||'').replace(/\\n/g,' | ').trim()),
        texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,300)}})()""")
    pg.screenshot(path=f"{OUT}/01-menu.png")

    # 2) walk telas por clique real nos botoes do menu
    def estado(nome,elem="hub"):
        if elem=="hub":
            return pg.evaluate("""(n)=>{var t=document.querySelector('#hub [data-tela="'+n+'"]');if(!t)return {existe:false};
                var rc=t.getBoundingClientRect();var s=getComputedStyle(t);
                var tit=t.querySelector('h2'); var olho=t.querySelector('.hb-olho');
                return {existe:true,on:t.classList.contains('on'),w:Math.round(rc.width),h:Math.round(rc.height),
                vis:s.visibility,op:+s.opacity,titulo:tit?tit.innerText:null,olho:olho?olho.innerText:null,
                texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,240),
                fundo:(function(){var f=t.querySelector('.hb-fundo');return f?getComputedStyle(f).backgroundImage:null})()}}""",nome)
        return pg.evaluate("""(n)=>{var g=document.getElementById(n);if(!g)return {existe:false};
            var rc=g.getBoundingClientRect();var s=getComputedStyle(g);
            return {existe:true,on:g.classList.contains('on'),disp:s.display,w:Math.round(rc.width),h:Math.round(rc.height),
            texto:(g.innerText||'').replace(/\\n/g,' / ').slice(0,240)}}""",nome)

    fluxo={}
    for rotulo,alvo,tipo in [("Garagem","garagem","g"),("Dinamômetro","dino","hub"),("Loja & Preparação","loja","hub"),
                             ("Pista","pre","hub"),("Ranking","ranking","hub"),("Perfil","perfil","hub")]:
        pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(700)
        c=clique(rotulo=rotulo)
        st=estado(alvo,tipo)
        # se saiu do hub (garagem), voltar
        st["clique"]={"txt":c.get("txt") if isinstance(c,dict) else None}
        st["hub_atual"]=pg.evaluate("HUB.atual()")
        fluxo[alvo]=st
        if alvo=="garagem":
            pg.wait_for_timeout(3000)
            pg.screenshot(path=f"{OUT}/02-garagem.png")
            try: pg.locator("#pista3d").screenshot(path=f"{OUT}/02-garagem-canvas.png")
            except Exception as e: st["shot_erro"]=str(e)[:80]
            r["garagem_extra"]=pg.evaluate("""(()=>{var g=document.getElementById('garagem');
               var cv=document.getElementById('pista3d').getBoundingClientRect();
               return {texto:(g.innerText||'').replace(/\\n/g,' / ').slice(0,300),canvas:[Math.round(cv.width),Math.round(cv.height)],
               estado:(window.__jogo?__jogo.estado().estado:null)}})()""")
    r["fluxo"]=fluxo

    # CORRIDA
    pg.evaluate("if(window.__jogo&&__jogo.garagem)__jogo.garagem()"); pg.wait_for_timeout(1200)
    try: pg.evaluate("window.__jogo.escolhe(window.__jogo.sistemas().carro)")
    except Exception as e: r["escolhe_erro"]=str(e)[:120]
    pg.wait_for_timeout(3500)
    r["corrida"]=pg.evaluate("""(()=>{try{var e=window.__jogo.estado();var h=document.getElementById('hud');
        var cv=document.getElementById('pista3d').getBoundingClientRect();
        return {estado:e.estado,camera:e.camera,dist:e.dist,carro:e.carro,fps:e.fps,
        hudOn:h.classList.contains('on'),canvas:[Math.round(cv.width),Math.round(cv.height)]}}catch(x){return{erro:String(x)}}})()""")
    pg.screenshot(path=f"{OUT}/03-corrida.png")
    try: pg.locator("#pista3d").screenshot(path=f"{OUT}/03-corrida-canvas.png")
    except Exception as e: r["shot_corrida_erro"]=str(e)[:80]

    # RESULTADO
    try:
        pg.evaluate("""HUD.resultado({reacao:0.214, tempo:9.83, vel:268, vitoria:true, dist:402,
          splits:[{d:60,t:1.9},{d:201,t:4.6},{d:402,t:9.83}]})""")
        pg.wait_for_timeout(1200)
        r["resultado"]=pg.evaluate("""(()=>{var t=document.getElementById('res');var rc=t.getBoundingClientRect();
            var s=getComputedStyle(t);return {on:t.classList.contains('on'),vis:s.visibility,op:+s.opacity,
            w:Math.round(rc.width),h:Math.round(rc.height),texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,200)}})()""")
        pg.screenshot(path=f"{OUT}/04-resultado.png")
    except Exception as e:
        r["resultado"]={"erro":str(e)[:150]}

    r["pageerrors"]=errs
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
