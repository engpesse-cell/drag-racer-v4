import json
from playwright.sync_api import sync_playwright
URL="https://bancada.listerfy.com.br/"
o={}
MEDE = """()=>new Promise(res=>{let n=0;const t0=performance.now();let last=t0,maxgap=0;
  function f(){const t=performance.now();const g=t-last;last=t;if(g>maxgap)maxgap=g;n++;
    if(t-t0<4000) requestAnimationFrame(f); else res({frames:n,maxgap_ms:Math.round(maxgap),span_ms:Math.round(t-t0)});}
  requestAnimationFrame(f);})"""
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
    pg.wait_for_timeout(3000)
    o["base"] = pg.evaluate(MEDE)
    o["renderer"] = pg.evaluate("""()=>{const r=window.__renderer;return {pr:r.getPixelRatio(),size:[r.domElement.width,r.domElement.height],shadows:r.shadowMap.enabled,tri:r.info.render.triangles,calls:r.info.render.calls};}""")
    pg.evaluate("()=>{window.__renderer.shadowMap.enabled=false;}")
    o["sem_sombra"] = pg.evaluate(MEDE)
    pg.evaluate("()=>{window.__renderer.setPixelRatio(0.5);}")
    o["sem_sombra_pr05"] = pg.evaluate(MEDE)
    pg.evaluate("()=>{window.__renderer.setPixelRatio(1);}")
    o["sombra_off_pr1"] = pg.evaluate(MEDE)
    pg.evaluate("()=>{window.__renderer.shadowMap.enabled=true;}")
    o["tudo_on"] = pg.evaluate(MEDE)
    b.close()
print(json.dumps(o,ensure_ascii=False,indent=1))
