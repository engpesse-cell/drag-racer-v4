import json, base64, hashlib, os
from playwright.sync_api import sync_playwright
OUT="/root/arrancada/conhecimento/portao15"
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.goto("https://bancada.listerfy.com.br/",wait_until="load",timeout=45000); pg.wait_for_timeout(4500)
    res={}
    def frame(nome):
        d=pg.evaluate("""()=>{var c=document.getElementById('pista3d');
            try{return c.toDataURL('image/png')}catch(e){return 'ERRO:'+e.message}}""")
        if not d.startswith("data:image"): return {"erro":d[:100]}
        raw=base64.b64decode(d.split(",",1)[1])
        path=f"{OUT}/{nome}.png"; open(path,"wb").write(raw)
        return {"path":path,"bytes":len(raw),"md5":hashlib.md5(raw).hexdigest()}

    # 1) garagem 3D (hub fechado)
    pg.evaluate("HUB.abre('menu')"); pg.wait_for_timeout(500)
    pg.evaluate("HUB.garagem()"); pg.wait_for_timeout(3500)
    res["estado_garagem"]=pg.evaluate("(window.__jogo?__jogo.estado().estado:null)")
    res["canvas_garagem"]=frame("10-canvas-garagem")
    res["garagem_visivel"]=pg.evaluate("""(()=>{var g=document.getElementById('garagem');var c=document.getElementById('pista3d');
        var s=getComputedStyle(c);return {garagemOn:g.classList.contains('on'),canvasDisp:s.display,canvasVis:s.visibility,
        hubOn:document.getElementById('hub').classList.contains('on')}})()""")

    # 2) corrida
    pg.evaluate("window.__jogo.escolhe(window.__jogo.sistemas().carro)"); pg.wait_for_timeout(5000)
    res["estado_corrida"]=pg.evaluate("""(()=>{var e=__jogo.estado();return {estado:e.estado,camera:e.camera,dist:e.dist,
        carro:e.carro,hudOn:document.getElementById('hud').classList.contains('on'),
        hubOn:document.getElementById('hub').classList.contains('on')}})()""")
    res["canvas_corrida"]=frame("11-canvas-corrida")
    # 3) acelera 2s e mede de novo (carro em movimento)
    pg.evaluate("__jogo.gas(true)"); pg.wait_for_timeout(2500)
    res["estado_andando"]=pg.evaluate("(()=>{var e=__jogo.estado();return {estado:e.estado,dist:e.dist,v:e.carro.v,rpm:e.carro.rpm}})()")
    res["canvas_corrida_andando"]=frame("12-canvas-corrida-andando")
    pg.evaluate("__jogo.gas(false)")
    b.close()
print(json.dumps(res,ensure_ascii=False,indent=1))
