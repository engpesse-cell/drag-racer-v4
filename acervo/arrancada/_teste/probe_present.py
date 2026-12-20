import json,sys
from playwright.sync_api import sync_playwright
URL="https://bancada.listerfy.com.br/"
MEDE="""(ms)=>new Promise(res=>{let n=0;const t0=performance.now();let last=t0,maxgap=0;
  function f(){const t=performance.now();const g=t-last;last=t;if(g>maxgap)maxgap=g;n++;
    if(t-t0<ms) requestAnimationFrame(f); else res({frames:n,maxgap_ms:Math.round(maxgap),span_ms:Math.round(t-t0),fps:+(n/((t-t0)/1000)).toFixed(1)});}
  requestAnimationFrame(f);})"""
o={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(URL, wait_until="domcontentloaded"); pg.wait_for_timeout(1200)
    o["pagina_sem_3d"] = pg.evaluate(MEDE, 2000)
    print(json.dumps(o,indent=1), flush=True)
    pg.click("text=ENTRAR", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=Garagem", timeout=8000); pg.wait_for_timeout(600)
    pg.click("text=VER EM 3D", timeout=10000)
    for _ in range(40):
        if pg.evaluate("()=>!!window.__renderer"): break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(2000)
    o["com_3d"] = pg.evaluate(MEDE, 3000)
    print(json.dumps(o,indent=1), flush=True)
    # canvas pequeno em CSS (o compositor deixa de compor 1280x800)
    pg.evaluate("()=>{const c=document.querySelector('canvas');window.__cv=c;c.style.width='320px';c.style.height='200px';}")
    o["canvas320_css"] = pg.evaluate(MEDE, 3000)
    print(json.dumps(o,indent=1), flush=True)
    pg.evaluate("()=>{window.__cv.style.width='';window.__cv.style.height='';}")
    b.close()
print(json.dumps(o,indent=1))
