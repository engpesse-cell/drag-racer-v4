import json
from playwright.sync_api import sync_playwright
URL="http://127.0.0.1:8123/index.html"
o={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_page(viewport={"width":1280,"height":800})
    erros=[]; logs=[]
    pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
    pg.on("console", lambda m: logs.append(m.type+": "+m.text[:160]))
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_selector('#hub .hb-tela[data-tela="login"].on', timeout=15000)
    pg.click("text=ENTRAR", timeout=8000)
    pg.wait_for_selector('#hub .hb-tela[data-tela="menu"].on', timeout=5000)
    pg.wait_for_timeout(500)
    pg.click("text=Garagem", timeout=8000)
    pg.wait_for_timeout(700)
    o["depois_garagem"]={"hub_cls":pg.evaluate("()=>document.getElementById('hub').className"),
        "gar_cls":pg.evaluate("()=>document.getElementById('garagem').className"),
        "barra":pg.evaluate("()=>document.getElementById('gar-barra').className"),
        "body":pg.evaluate("()=>document.body.className")}
    o["voltar_parent"]=pg.evaluate("()=>{const v=[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent))[0];return {pai:v?v.parentElement.parentElement.id||v.parentElement.className:null, w:Math.round(v.getBoundingClientRect().width)};}")
    pg.evaluate("()=>{const v=[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent))[0]; v.click();}")
    pg.wait_for_timeout(600)
    o["depois_voltar"]={"hub_cls":pg.evaluate("()=>document.getElementById('hub').className"),
        "telas_on":pg.evaluate("()=>[...document.querySelectorAll('#hub .hb-tela.on')].map(e=>e.dataset.tela)"),
        "gar_cls":pg.evaluate("()=>document.getElementById('garagem').className"),
        "barra":pg.evaluate("()=>document.getElementById('gar-barra').className"),
        "body":pg.evaluate("()=>document.body.className"),
        "voltar_parent":pg.evaluate("()=>{const v=[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent))[0];return v?v.closest('.hb-tela')?.dataset.tela||v.parentElement.className:null;}")}
    o["erros"]=erros; o["logs"]=[l for l in logs if 'error' in l][:8]
    b.close()
print(json.dumps(o,ensure_ascii=False,indent=1))
