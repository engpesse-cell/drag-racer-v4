import asyncio, json
from playwright.async_api import async_playwright

RAIZ = "https://bancada.listerfy.com.br/?probe=fluxo1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:180]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:180]))
        await pg.goto(RAIZ, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(2500)
        # tela principal: preenche nome e clica "Entrar na pista"
        try:
            await pg.fill("#piloto", "Cleiton")
        except Exception as e:
            logs.append("sem #piloto " + str(e)[:80])
        await pg.screenshot(path="/tmp/f1_principal.png", timeout=30000)
        await pg.evaluate("""() => { const b=[...document.querySelectorAll('button')].find(x=>/entrar na pista/i.test(x.textContent)); if(b) b.click(); }""")
        await pg.wait_for_timeout(1200)
        aberto = await pg.evaluate("() => !!(window.FluxoLargada && FluxoLargada.aberto)")
        await pg.screenshot(path="/tmp/f2_fluxo.png", timeout=30000)
        # escolhe pista Litoral e veiculo Corvette
        await pg.evaluate("""() => { const b=document.querySelector('[data-pista=litoral]'); if(b) b.click(); }""")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const b=document.querySelector('[data-carro=corvette]'); if(b) b.click(); }""")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path="/tmp/f3_escolha.png", timeout=30000)
        await pg.evaluate("() => document.getElementById('fx-jogar').click()")
        await pg.wait_for_timeout(6000)
        url = pg.url
        st = await pg.evaluate("() => window.__jogo ? __jogo.estado() : null")
        print("FLUXO_ABERTO", aberto)
        print("URL", url)
        print("ESTADO", json.dumps(st and {"estado": st.get("estado"), "carro": (st.get("carro") or {}).get("id")}))
        for l in logs:
            if any(k in l for k in ["cenario", "jogo", "ERR", "fluxo"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
