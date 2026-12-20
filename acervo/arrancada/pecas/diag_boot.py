
import json
from playwright.sync_api import sync_playwright
URL = "https://bancada.listerfy.com.br/antigo.html?carro=audi&pista=rota66&modo=livre&auto=1"
msgs = []
with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
    pg = br.new_page(viewport={"width":720,"height":405})
    pg.on("console", lambda m: msgs.append(m.text[:160]))
    pg.on("pageerror", lambda e: msgs.append("ERRO: "+str(e)[:200]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
    for i in range(12):
        pg.wait_for_timeout(5000)
        st = pg.evaluate("({jogo: !!window.__jogo, cena: !!window.__cena, etapa: window.__bootEtapa || null, um: typeof window.THREE})")
        print(i*5+5, st, flush=True)
        if st["jogo"] and st["cena"]: break
    br.close()
print(json.dumps(msgs[-18:], ensure_ascii=False, indent=1))
