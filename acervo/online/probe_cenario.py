import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=cen1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:200]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:200]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(3000)
        # loga se pedir
        try:
            await pg.evaluate("() => { const b=document.querySelector('#btnLogin,#entrar,.entrar'); if(b) b.click(); }")
        except Exception: pass
        await pg.wait_for_timeout(2500)
        try:
            await pg.evaluate("() => { const b=[...document.querySelectorAll('button')].find(x=>/COME|ENTRAR|JOGAR|INICI/i.test(x.textContent)); if(b) b.click(); }")
        except Exception: pass
        await pg.wait_for_timeout(6000)
        try:
            await pg.evaluate("() => window.Jogo && Jogo.carrega()")
        except Exception as e: logs.append("carrega " + str(e)[:120])
        await pg.wait_for_timeout(12000)
        info = await pg.evaluate("""() => {
          const o = {cen: window.Cenario ? Cenario.pecas() : null,
                     jogo: !!window.__jogo, estado: window.__jogo ? __jogo.estado() : null,
                     etapa: window.__bootEtapa || null};
          return o;
        }""")
        print("INFO", json.dumps(info))
        try:
            await pg.evaluate("() => { if(window.__jogo) __jogo.escolhe('busa'); }")
        except Exception as e: logs.append("escolhe " + str(e)[:120])
        await pg.wait_for_timeout(6000)
        # segura D por 1s para medir volante
        await pg.keyboard.down("d")
        await pg.wait_for_timeout(900)
        await pg.keyboard.up("d")
        d1 = await pg.evaluate("() => window.__direcao || null")
        await pg.screenshot(path="/tmp/cen1.png", timeout=90000)
        print("DIR", json.dumps(d1))
        print("LOGS")
        for l in logs:
            if any(k in l for k in ["cenario", "jogo", "Cenario", "ERR", "MONTAGL", "RODAS", "3D", "carrega"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
