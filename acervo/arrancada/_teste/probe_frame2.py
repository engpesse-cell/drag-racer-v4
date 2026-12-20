import json
from playwright.sync_api import sync_playwright
URL="https://bancada.listerfy.com.br/"
o={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(1200)
    pg.click("text=ENTRAR", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=Garagem", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("()=>!!window.__renderer"): break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(2000)
    pg.evaluate("""()=>{const r=window.__renderer; if(!r.__patched){const orig=r.render.bind(r);
      window.__amostras=[]; r.render=function(s,c){const t=performance.now();orig(s,c);
        window.__amostras.push(Math.round(performance.now()-t)); if(window.__amostras.length>6) window.__amostras.shift();};
      r.__patched=true;}}""")
    pg.wait_for_timeout(30000)
    o["render_ms"] = pg.evaluate("()=>window.__amostras")
    o["info"] = pg.evaluate("()=>{const r=window.__renderer;return {f:r.info.render.frame,tri:r.info.render.triangles,calls:r.info.render.calls,geo:r.info.memory.geometries,tex:r.info.memory.textures};}")
    # quantas luzes/sombras na cena? pega a cena pelo patch da proxima chamada
    o["cena"] = pg.evaluate("""()=>{const r=window.__renderer; let sc=null;
      const o2=r.render; r.render=function(s,c){sc=s; r.render=o2; o2(s,c);};
      return 'patch armado';}""")
    pg.wait_for_timeout(15000)
    o["cena_info"] = pg.evaluate("""()=>{const r=window.__renderer; return {prog:r.info.programs?r.info.programs.length:null};}""")
    b.close()
print(json.dumps(o,ensure_ascii=False,indent=1))
