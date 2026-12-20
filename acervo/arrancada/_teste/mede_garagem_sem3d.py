import time, json, sys
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
out = {"logs": []}

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1440,"height":900})
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: out["logs"].append(m.type+": "+m.text) if m.type in ("error","warning") else None)
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_selector('#hub .hb-tela[data-tela="login"].on', timeout=15000)
    out["t_login"] = pg.evaluate("performance.now()")
    # ENTRAR
    pg.click('#hub .hb-tela[data-tela="login"] .hb-bt')
    pg.wait_for_selector('#hub .hb-tela[data-tela="menu"].on', timeout=8000)
    out["menu_btns"] = pg.eval_on_selector_all('#hub .hb-tela[data-tela="menu"] .hb-bt', "els=>els.map(e=>e.textContent.trim())")
    out["tem_renderer_antes"] = pg.evaluate("!!window.__renderer")
    out["tem_jogo_antes"] = pg.evaluate("!!window.__jogo")
    out["hub_montado"] = pg.evaluate("!!document.getElementById('hub')")
    out["carros_json_len"] = pg.evaluate("fetch('carros.json').then(r=>r.json()).then(j=>(j.carros||[]).length)")

    # clique em GARAGEM cronometrado
    t0 = time.perf_counter()
    pg.click('#hub .hb-tela[data-tela="menu"] .hb-bt:has-text("Garagem")')
    try:
        pg.wait_for_function("""() => {
            const t=document.querySelector('#hub .hb-tela[data-tela=\"garagem\"]');
            if(!t) return false;
            const on=t.classList.contains('on');
            const vis=getComputedStyle(t).display!=='none';
            const n=t.querySelectorAll('.hb-item').length;
            return on && vis && n>0;
        }""", timeout=10000, polling=20)
        out["garagem_ms"] = round((time.perf_counter()-t0)*1000,1)
    except Exception as e:
        out["garagem_ms"] = "TIMEOUT>10000"
        out["garagem_erro"] = str(e)[:200]
    out["garagem_estado"] = pg.evaluate("""() => {
        const t=document.querySelector('#hub .hb-tela[data-tela=\"garagem\"]');
        if(!t) return {existe:false};
        const cs=getComputedStyle(t);
        return {existe:true, display:cs.display, opacity:cs.opacity, classes:t.className,
                visivel:t.offsetParent!==null || cs.display!=='none',
                cards_hb_item:t.querySelectorAll('.hb-item').length,
                cards_hb_card:t.querySelectorAll('.hb-card').length,
                filhos:t.children.length, html:t.innerHTML.length,
                hub_on:document.getElementById('hub').className};
    }""")
    out["jogo_garagem"] = pg.evaluate("""() => {const g=document.getElementById('garagem'); return g?{display:getComputedStyle(g).display, cls:g.className, cards:g.querySelectorAll('.gar-card').length}:null;}""")
    out["errors"] = errs
    b.close()

print(json.dumps(out, ensure_ascii=False, indent=1))
