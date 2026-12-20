import json
from playwright.sync_api import sync_playwright
URL="https://bancada.listerfy.com.br/"
o={}
MEDE="""()=>new Promise(res=>{let n=0;const t0=performance.now();let last=t0,maxgap=0;
  function f(){const t=performance.now();const g=t-last;last=t;if(g>maxgap)maxgap=g;n++;
    if(t-t0<4000) requestAnimationFrame(f); else res({frames:n,maxgap_ms:Math.round(maxgap),span_ms:Math.round(t-t0)});}
  requestAnimationFrame(f);})"""
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(1200)
    o["sem_3d_rAF"] = pg.evaluate(MEDE)                      # baseline: página sem 3D
    pg.click("text=ENTRAR", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=Garagem", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("()=>!!window.__renderer"): break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(2000)
    o["com_3d_rAF"] = pg.evaluate(MEDE)
    pg.evaluate("()=>{window.__renderer.setAnimationLoop&&0; window.__pausado=true;}")
    # esconde o canvas -> o apresentador para de compor a cena
    pg.evaluate("()=>{const c=document.querySelector('canvas');window.__cv=c;c.style.display='none';}")
    o["canvas_oculto_rAF"] = pg.evaluate(MEDE)
    pg.evaluate("()=>{window.__cv.style.display='block';}")
    o["canvas_volta_rAF"] = pg.evaluate(MEDE)
    b.close()
print(json.dumps(o,ensure_ascii=False,indent=1))
