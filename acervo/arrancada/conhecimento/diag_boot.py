import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1440,"height":900})
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=45000)
    pg.wait_for_timeout(5000)
    d = pg.evaluate("""(()=>{
      var o={};
      o.hubOn = document.getElementById('hub')?document.getElementById('hub').className:null;
      o.bodyCls = document.body.className;
      var telaLogin = document.querySelector('#hub [data-tela="login"]');
      o.loginOn = telaLogin?telaLogin.className:null;
      var bt = document.querySelector('#hub button.hb-bt');
      if(bt){var rc=bt.getBoundingClientRect();var s=getComputedStyle(bt);
        o.bt={box:[Math.round(rc.x),Math.round(rc.y),Math.round(rc.width),Math.round(rc.height)],
        vis:s.visibility,op:s.opacity,disp:s.display,pe:s.pointerEvents,z:s.zIndex};}
      var carr=document.getElementById('carregando');
      if(carr){var r2=carr.getBoundingClientRect();var s2=getComputedStyle(carr);
        o.carregando={disp:s2.display,vis:s2.visibility,op:s2.opacity,box:[Math.round(r2.width),Math.round(r2.height)],txt:(carr.innerText||'').slice(0,80)};}
      var el=document.elementFromPoint(720,450);
      o.elementNoCentro = el? (el.tagName+'#'+el.id+'.'+el.className).slice(0,120):null;
      var h=document.getElementById('hub'); if(h){var s3=getComputedStyle(h);o.hubStyle={disp:s3.display,vis:s3.visibility,op:s3.opacity,z:s3.zIndex};}
      o.ordem = Array.from(document.body.children).map(e=>e.tagName+'#'+e.id+'.'+(e.className||'').slice(0,30));
      return o;})()""")
    print(json.dumps(d,ensure_ascii=False,indent=1))
    print("ERRS", errs)
    pg.screenshot(path="/root/arrancada/conhecimento/portao15/00-boot.png")
    b.close()
