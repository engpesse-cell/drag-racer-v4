import json, time
from playwright.sync_api import sync_playwright

pend={}
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    pg=b.new_page(viewport={"width":1440,"height":900})
    erros=[]
    pg.on("console", lambda m: erros.append((m.type,m.text[:160]))) 
    pg.on("pageerror", lambda e: erros.append(("pageerror",str(e)[:160])))
    pg.on("request", lambda r: pend.__setitem__(r.url, time.time()))
    pg.on("requestfinished", lambda r: pend.pop(r.url, None))
    pg.on("requestfailed", lambda r: pend.pop(r.url, None))
    t0=time.time()
    try:
        pg.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded", timeout=25000)
        print("DCL em %.0f ms" % ((time.time()-t0)*1000))
    except Exception as e:
        print("DCL TIMEOUT:", str(e)[:120])
    pg.wait_for_timeout(6000)
    print("\nAINDAS PENDENTES (%d):" % len(pend))
    for u,t in list(pend.items())[:15]:
        print("  %.1fs atras %s" % (time.time()-t, u[:140]))
    info=pg.evaluate("""() => ({
        ready: document.readyState,
        three: typeof THREE, jogo: typeof window.Jogo, hub: typeof window.HUB,
        tela: document.querySelector('.hb-tela.on')?.innerText?.slice(0,50) || null,
        botoes: [...document.querySelectorAll('button')].map(b=>b.innerText.trim().slice(0,24)).filter(Boolean).slice(0,10)
    })""")
    print("\nESTADO:", json.dumps(info, ensure_ascii=False))
    try:
        pg.locator("button.hb-bt", has_text="ENTRAR").first.click(timeout=4000)
        pg.wait_for_timeout(1500)
        print("APOS CLIQUE:", pg.evaluate("document.querySelector('.hb-tela.on')?.innerText?.slice(0,40)"))
    except Exception as e:
        print("FALHA CLIQUE:", str(e)[:160])
    print("\nCONSOLE:", [e for e in erros if e[0] in ("error","pageerror","warning")][:8])
    pg.screenshot(path="/tmp/bancada_agora.png")
    b.close()
