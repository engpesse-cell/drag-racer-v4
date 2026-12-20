import json, time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1440,"height":900})
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=45000)
    amostras=[]
    for i in range(10):
        pg.wait_for_timeout(2000)
        s = pg.evaluate("""(()=>{var c=document.getElementById('carregando');var st=getComputedStyle(c);
          var bt=document.querySelector('#hub button.hb-bt');var rc=bt?bt.getBoundingClientRect():null;
          return {t:Math.round(performance.now()),cargCls:c.className,cargDisp:st.display,cargOp:st.opacity,cargZ:st.zIndex,
          cargTxt:(c.innerText||'').replace(/\\n/g,' ').slice(0,60),
          btBox:rc?[+rc.x.toFixed(1),+rc.y.toFixed(1),+rc.width.toFixed(1),+rc.height.toFixed(1)]:null,
          hubAtual:window.HUB?HUB.atual():null, estado:(window.__jogo?__jogo.estado().estado:null)}})()""")
        amostras.append(s)
        if s["cargDisp"]=="none": break
    print(json.dumps(amostras,ensure_ascii=False,indent=1))
    pg.screenshot(path="/root/arrancada/conhecimento/portao15/00-boot15s.png")
    b.close()
