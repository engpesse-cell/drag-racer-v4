import time, json, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8123/index.html"
o = {}
INSTR = """
window.__lat = {click: null, vis: null, alvo: null};
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('button') : null;
  if (!b) return;
  window.__lat.click = Math.round(performance.now());
  window.__lat.alvo = (b.textContent || '').trim().slice(0, 24);
}, true);
"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width":1280,"height":800})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
    pg.goto(URL, wait_until="domcontentloaded")
    pg.wait_for_selector('#hub .hb-tela[data-tela="login"].on', timeout=15000)
    pg.evaluate(INSTR)

    # --- C4 sem 3D: clique em GARAGEM medido DENTRO da página
    pg.click("text=ENTRAR", timeout=8000)
    pg.wait_for_selector('#hub .hb-tela[data-tela="menu"].on', timeout=5000)
    pg.wait_for_timeout(700)
    o["voltars"] = pg.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent)).length")
    o["menu_botoes"] = pg.eval_on_selector_all('#hub .hb-tela[data-tela="menu"] .hb-bt', "els=>els.map(e=>e.textContent.trim().slice(0,18))")
    pg.evaluate("()=>{window.__lat.vis=null;}")
    t0 = time.perf_counter()
    pg.click("text=Garagem", timeout=8000)
    pg.wait_for_function("""()=>{const g=document.getElementById('garagem');
        return g && getComputedStyle(g).display==='block' && g.querySelectorAll('.gar-card').length>0;}""",
        timeout=10000, polling=10)
    o["c4_playwright_ms"] = round((time.perf_counter()-t0)*1000, 1)
    o["c4_pagina_ms"] = pg.evaluate("()=>window.__lat.click===null?null:Math.round(performance.now()-window.__lat.click)")
    o["c4"] = pg.evaluate("""()=>{const g=document.getElementById('garagem');
        return {disp:getComputedStyle(g).display, cards:g.querySelectorAll('.gar-card').length,
                renderer: !!window.__renderer};}""")
    # segunda abertura (já desenhada)
    pg.evaluate("()=>{window.__lat.click=null;}")
    pg.click("text=← VOLTAR", timeout=8000)
    pg.wait_for_selector('#hub .hb-tela[data-tela="menu"].on', timeout=5000)
    t0 = time.perf_counter()
    pg.click("text=Garagem", timeout=8000)
    pg.wait_for_function("""()=>getComputedStyle(document.getElementById('garagem')).display==='block'""", timeout=5000, polling=10)
    o["c4_reabre_playwright_ms"] = round((time.perf_counter()-t0)*1000, 1)
    o["c4_reabre_pagina_ms"] = pg.evaluate("()=>Math.round(performance.now()-window.__lat.click)")

    # --- 3D
    t0 = time.perf_counter()
    pg.click("text=VER EM 3D", timeout=10000)
    ok = False
    for _ in range(60):
        if pg.evaluate("()=>!!window.__renderer"):
            ok = True; break
        pg.wait_for_timeout(250)
    o["boot3d_s"] = round(time.perf_counter()-t0, 2)
    o["boot3d_ok"] = ok
    pg.wait_for_timeout(4000)
    o["card_apos_3d"] = pg.evaluate("()=>document.querySelectorAll('#garagem .gar-card').length")
    o["garagem_disp_apos_3d"] = pg.evaluate("()=>getComputedStyle(document.getElementById('garagem')).display")
    o["voltars_apos_3d"] = pg.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>/← VOLTAR/.test(b.textContent)).length")

    # --- C3: VOLTAR com 3D rodando
    pg.evaluate("()=>{window.__lat.click=null;}")
    t0 = time.perf_counter()
    try:
        pg.click("text=← VOLTAR", timeout=10000)
        o["c3_voltou"] = True
    except Exception as e:
        o["c3_voltou"] = False
        o["c3_erro"] = type(e).__name__
    o["c3_playwright_ms"] = round((time.perf_counter()-t0)*1000)
    o["c3_menu_on"] = pg.evaluate("()=>{const t=document.querySelector('#hub .hb-tela[data-tela=\"menu\"].on');return !!t;}")
    o["c3_pagina_ms"] = pg.evaluate("()=>window.__lat.click===null?null:Math.round(performance.now()-window.__lat.click)")

    # --- todos os botões do sidebar com o 3D rodando
    medidas = {}
    for rot in ["Dinamômetro", "Loja", "Pista", "Ranking", "Perfil"]:
        try:
            pg.evaluate("()=>{window.__lat.click=null;}")
            t0 = time.perf_counter()
            pg.click("text=" + rot, timeout=10000)
            dt = round((time.perf_counter()-t0)*1000)
            on = pg.evaluate("()=>{const t=document.querySelector('#hub .hb-tela.on');return t?t.dataset.tela:null;}")
            medidas[rot] = {"playwright_ms": dt, "tela": on,
                            "pagina_ms": pg.evaluate("()=>window.__lat.click===null?null:Math.round(performance.now()-window.__lat.click)")}
            pg.click("text=← VOLTAR", timeout=10000)
        except Exception as e:
            medidas[rot] = {"erro": type(e).__name__}
    o["sidebar_pos3d"] = medidas
    o["erros"] = erros[:6]
    b.close()

print(json.dumps(o, ensure_ascii=False, indent=1))
