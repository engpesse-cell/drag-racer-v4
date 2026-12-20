from playwright.sync_api import sync_playwright
import json, time

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width":393,"height":659}, device_scale_factor=3,
                        is_mobile=True, has_touch=True, user_agent=UA, locale="pt-BR")
    pg = ctx.new_page()
    logs=[]
    pg.on("console", lambda m: logs.append((m.type, m.text[:200])))
    pg.on("pageerror", lambda e: logs.append(("pageerror", str(e)[:200])))
    reqs=[]
    pg.on("request", lambda r: reqs.append(r.url))

    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=45000)
    pg.wait_for_timeout(1200)
    print("tela inicial:", pg.evaluate("document.body.innerText.trim().slice(0,80)").replace("\n"," / "))

    # handler present on VER EM 3D?
    def snap(tag):
        d = pg.evaluate("""() => ({
            jogo: typeof window.Jogo, estado: window.Jogo ? window.Jogo.estado() : null,
            __jogo: typeof window.__jogo, THREE: typeof window.THREE,
            scripts: [].map.call(document.querySelectorAll('script[src]'), e=>e.getAttribute('src')),
            bt3d: !!document.querySelector('.gp-palco'),
            bt3d_onclick: !!(document.querySelector('.gp-palco')||{}).onclick,
            bt3d_acao: (document.querySelector('.gp-palco')||{}).__acao || null
        })""")
        print(tag, json.dumps(d, ensure_ascii=False))
        return d

    snap("[antes]")

    # conta cliques reais que chegam ao botao VER EM 3D
    pg.evaluate("""() => {
        window.__cliques3d = 0;
        document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.gp-palco')) window.__cliques3d++; }, true);
    }""")

    # ENTRAR
    pg.get_by_text("ENTRAR", exact=True).first.click()
    pg.wait_for_timeout(700)
    print("apos ENTRAR:", pg.evaluate("document.querySelector('.hb-tela.on') && document.querySelector('.hb-tela.on').className"))
    # Garagem
    pg.get_by_text("Garagem", exact=True).first.click()
    pg.wait_for_timeout(900)
    print("apos Garagem:", pg.evaluate("[document.querySelector('.hb-tela.on') && document.querySelector('.hb-tela.on').className, !!document.querySelector('.gp-foto')]"))
    snap("[garagem]")

    img = pg.evaluate("() => { var i=document.querySelector('.gp-foto'); return i?{src:i.src, w:i.naturalWidth, h:i.naturalHeight, ok:i.complete && i.naturalWidth>0}:null }")
    print("foto do painel:", img)

    # o clique que o dono deu
    t0=time.time()
    pg.click(".gp-palco")
    pg.wait_for_timeout(1500)
    print("cliques capturados no VER EM 3D:", pg.evaluate("window.__cliques3d"), "| dt=%.2fs" % (time.time()-t0))
    d = snap("[depois VER EM 3D]")
    novos = [u for u in reqs if any(k in u for k in ("three.min.js","GLTFLoader","pista.js","jogo.js","exposicao.js","fisica.js"))]
    print("pedidos de 3D disparados:", novos if novos else "NENHUM")
    print("console:", [l for l in logs if l[0] in ("error","pageerror","warning")][:10])
    b.close()
