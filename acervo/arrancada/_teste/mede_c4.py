import time, json, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099/index.html"
o = {}

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width":1280,"height":800})
    erros=[]
    pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_selector('#hub .hb-tela[data-tela="login"].on', timeout=15000)
    pg.wait_for_timeout(500)
    o["voltars_no_dom"] = pg.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent)).length")
    t=time.perf_counter()
    pg.click("text=ENTRAR", timeout=8000)
    pg.wait_for_selector('#hub .hb-tela[data-tela="menu"].on', timeout=5000)
    o["entrar_ms"]=round((time.perf_counter()-t)*1000)

    # ---- C4: GARAGEM no clique, SEM 3D
    t0=time.perf_counter()
    pg.click("text=Garagem", timeout=8000)
    try:
        pg.wait_for_function("""()=>{const g=document.getElementById('garagem');
            return g && getComputedStyle(g).display==='block' && g.querySelectorAll('.gar-card').length>0;}""",
            timeout=10000, polling=10)
        o["garagem_ms"]=round((time.perf_counter()-t0)*1000,1)
    except Exception as e:
        o["garagem_ms"]="TIMEOUT"
    o["renderer_antes"]=pg.evaluate("()=>!!window.__renderer")
    o["garagem"]=pg.evaluate("""()=>{const g=document.getElementById('garagem');
        const r=g.getBoundingClientRect();
        return {disp:getComputedStyle(g).display,w:Math.round(r.width),h:Math.round(r.height),
                cards:g.querySelectorAll('.gar-card').length,
                nomes:[...g.querySelectorAll('.gc-nome')].slice(0,3).map(e=>e.textContent),
                card1:(g.querySelector('.gar-card')||{}).innerText,
                barra:document.getElementById('gar-barra')?getComputedStyle(document.getElementById('gar-barra')).display:'sem barra',
                voltar_visivel:(()=>{const v=[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent))[0];
                  if(!v)return 'sem botao'; const rr=v.getBoundingClientRect(); return {w:Math.round(rr.width),h:Math.round(rr.height),x:Math.round(rr.x),y:Math.round(rr.y)};})()};}""")
    o["erros_ate_aqui"]=erros[:5]
    b.close()

print(json.dumps(o, ensure_ascii=False, indent=1))
