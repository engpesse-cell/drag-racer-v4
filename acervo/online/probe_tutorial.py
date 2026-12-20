import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 720})
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:160]))
        pg.on("console", lambda m: logs.append(m.text[:160]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        for i in range(40):
            if await pg.evaluate("() => !!window.Tutorial"):
                break
            await pg.wait_for_timeout(1000)
        print("Tutorial existe:", await pg.evaluate("() => !!window.Tutorial"))
        for i in range(20):
            st = await pg.evaluate("() => window.Tutorial.estado()")
            if st.get("aberto"):
                break
            await pg.wait_for_timeout(1000)
        print("estado tutorial:", st)
        print("painel:", await pg.evaluate("""() => { const t=document.querySelector('#tutTitulo'); const box=t&&t.parentElement;
            return {titulo: t? t.textContent : null, visivel: !!(box && box.style.display!=='none' && box.offsetParent!==null)}; }"""))
        # passo 1: acelerar
        await pg.keyboard.down(" ")
        await pg.wait_for_timeout(6000)
        e1 = await pg.evaluate("() => {const e=__jogo.estado(); return {estado:e.estado, v:e.carro&&e.carro.v, rpm:e.carro&&e.carro.rpm, marcha:e.carro&&e.carro.marcha, tut:window.Tutorial.estado()};}")
        print("depois do gas:", e1)
        await pg.keyboard.press("ArrowUp")
        await pg.wait_for_timeout(3000)
        e2 = await pg.evaluate("() => {const e=__jogo.estado(); return {marcha:e.carro&&e.carro.marcha, v:e.carro&&e.carro.v, tut:window.Tutorial.estado()};}")
        print("depois da seta:", e2)
        print("erros:", [l for l in logs if l.startswith("ERR")][:4])
        await b.close()

asyncio.run(main())
