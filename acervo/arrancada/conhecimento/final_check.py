import json
from playwright.sync_api import sync_playwright
OUT="/root/arrancada/conhecimento/portao15"
r={}; errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.on("pageerror",lambda e:errs.append(str(e)[:250]))
    pg.goto("https://bancada.listerfy.com.br/",wait_until="load",timeout=45000); pg.wait_for_timeout(6000)
    e=pg.evaluate("""(()=>{var b=document.querySelector("#hub [data-tela='login'] button.hb-bt");var rc=b.getBoundingClientRect();return{x:rc.x+rc.width/2,y:rc.y+rc.height/2}})()""")
    pg.mouse.click(e["x"],e["y"]); pg.wait_for_timeout(1000)
    pg.evaluate("HUB.fecha()"); pg.wait_for_timeout(500)
    pg.evaluate("""HUD.resultado({distancia:402, et:9.834, etRival:null, venceu:true, empate:false,
        velFinal:268.4, reacao:0.214})""")
    pg.wait_for_timeout(1500)
    r["resultado"]=pg.evaluate("""(()=>{var t=document.getElementById('res');var s=getComputedStyle(t);
        return {on:t.classList.contains('on'),op:+s.opacity,texto:(t.innerText||'').replace(/\\n/g,' / ').slice(0,220)}})()""")
    pg.screenshot(path=f"{OUT}/50-resultado.png",timeout=120000,animations="disabled")
    # fontes efetivas por elemento
    r["fontes"]=pg.evaluate("""(()=>{var out={};
        [['body','body'],['h2-hub','#hub h2'],['botao','#hub button'],['hud','#hud *'],['res','#res h2']].forEach(function(a){
            var e=document.querySelector(a[1]); if(e) out[a[0]]=getComputedStyle(e).fontFamily;});
        var carregadas=[]; document.fonts.forEach(function(f){if(f.status==='loaded')carregadas.push(f.family+'/'+f.weight)});
        out['carregadas']=Array.from(new Set(carregadas)); out['total_faces']=document.fonts.size;
        return out;})()""")
    r["pageerrors"]=errs
    b.close()
print(json.dumps(r,ensure_ascii=False,indent=1))
