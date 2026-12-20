from playwright.sync_api import sync_playwright
import json, time

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
SEL = "#hub [data-tela='garagem'] .hb-card .hb-bt-mini"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width":393,"height":659}, device_scale_factor=3,
                        is_mobile=True, has_touch=True, user_agent=UA, locale="pt-BR")
    pg = ctx.new_page()
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
    reqs=[]
    pg.on("request", lambda r: reqs.append(r.url))

    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=45000)
    pg.wait_for_timeout(1000)
    pg.get_by_text("ENTRAR", exact=True).first.click()
    pg.wait_for_timeout(600)
    pg.get_by_text("Garagem", exact=True).first.click()
    pg.wait_for_timeout(900)

    n = pg.evaluate("() => document.querySelectorAll(\"%s\").length" % SEL)
    print("botoes 'VER EM 3D' no card (hb-bt-mini):", n)
    pg.evaluate("""() => {
        window.__t = {cliques:0, fecha:0, responde:0};
        document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.hb-bt-mini')) window.__t.cliques++; }, true);
        var f = HUB.fecha; HUB.fecha = function(){ window.__t.fecha++; return f.apply(this, arguments); };
        setInterval(()=>{ window.__t.responde++; }, 100);
    }""")

    t0=time.time()
    pg.evaluate("() => document.querySelector(\"%s\").click()" % SEL)
    pg.wait_for_timeout(3000)
    r = pg.evaluate("""() => ({
        cliques: window.__t.cliques, fecha: window.__t.fecha, ticks: window.__t.responde,
        __jogo: typeof window.__jogo, THREE: typeof window.THREE,
        jogoEstado: window.Jogo ? window.Jogo.estado() : null,
        telaVisivel: (document.querySelector('.hb-tela.on')||{}).id || (document.querySelector('.hb-tela.on')||{}).className,
        carregou3d: [].map.call(document.querySelectorAll('script[src]'), e=>e.getAttribute('src')).filter(s=>/three|GLTF|pista|jogo|exposicao/.test(s)),
        aviso3d: (document.querySelector('.aviso3d')||{}).textContent || null
    })""")
    print("dt=%.1fs" % (time.time()-t0), json.dumps(r, ensure_ascii=False))
    print("erros JS:", errs[:5] if errs else "nenhum")
    pedidos3d = [u for u in reqs if any(k in u for k in ("three.min.js","GLTFLoader","pista.js","jogo.js","exposicao.js"))]
    print("pedidos de 3D disparados:", pedidos3d if pedidos3d else "NENHUM")
    b.close()
