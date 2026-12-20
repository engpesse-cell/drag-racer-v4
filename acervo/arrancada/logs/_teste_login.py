import json, time
from playwright.sync_api import sync_playwright

erros=[]; warns=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    pg.on("console", lambda m: (erros if m.type=="error" else warns).append(m.text[:200]))
    pg.on("pageerror", lambda e: erros.append("PAGEERROR: "+str(e)[:200]))
    t0=time.time()
    pg.goto("https://bancada.listerfy.com.br/", wait_until="load", timeout=30000)
    print("load em %.0f ms" % ((time.time()-t0)*1000))
    pg.wait_for_timeout(2500)
    info=pg.evaluate("""() => ({
        three: typeof THREE,
        jogo: typeof window.Jogo,
        hub: typeof window.HUB,
        tela: document.querySelector('.hb-tela.on')?.innerText?.slice(0,60) || null,
        botoes: [...document.querySelectorAll('button')].map(b=>b.innerText.trim().slice(0,30)).filter(Boolean).slice(0,12),
        scripts: [...document.scripts].map(s=>s.src.split('/').pop()).filter(Boolean)
    })""")
    print("HUD:", json.dumps(info, ensure_ascii=False))
    # clicar ENTRAR
    try:
        btn = pg.locator("button.hb-bt", has_text="ENTRAR").first
        btn.click(timeout=5000)
        pg.wait_for_timeout(1500)
        print("depois do clique tela:", pg.evaluate("document.querySelector('.hb-tela.on')?.innerText?.slice(0,40)"))
    except Exception as e:
        print("FALHA CLIQUE ENTRAR:", str(e)[:200])
    print("ERROS CONSOLE:", len(erros), erros[:6])
    pg.screenshot(path="/tmp/bancada_agora.png")
    b.close()
