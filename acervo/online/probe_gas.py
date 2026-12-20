import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    erros = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 1000, "height": 600})
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("C:%s" % m.text[:160]) if m.type == "error" else None)
        await pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
        # espera o jogo existir e o carro montar
        for _ in range(60):
            ok = await pg.evaluate("() => !!(window.__jogo && window.__jogo.estado().carro)")
            if ok: break
            await pg.wait_for_timeout(500)
        e0 = await pg.evaluate("() => { const s = window.__jogo.estado(); return {e:s.estado, carro:s.carro, ent:s.entradas, cfg:s.cfg, fps:s.fps}; }")
        print("ANTES :", json.dumps(e0)[:420])
        # foca o corpo e segura o espaco de verdade
        await pg.click("body", position={"x": 500, "y": 300})
        await pg.keyboard.down(" ")
        amostras = []
        for i in range(8):
            await pg.wait_for_timeout(700)
            s = await pg.evaluate("() => { const s = window.__jogo.estado(); return {x:s.carro&&s.carro.x, v:s.carro&&s.carro.v, rpm:s.carro&&s.carro.rpm, m:s.carro&&s.carro.marcha, gas:s.entradas.gas, e:s.estado, t:s.tempo}; }")
            amostras.append(s)
        await pg.keyboard.up(" ")
        print("DURANTE:")
        for i, s in enumerate(amostras):
            print("  %.1fs" % (0.7 * (i + 1)), json.dumps(s)[:220])
        e1 = await pg.evaluate("() => { const s = window.__jogo.estado(); return {e:s.estado, carro:s.carro, ent:s.entradas, erro:s.erro, soma:s.som}; }")
        print("DEPOIS :", json.dumps(e1)[:500])
        print("ERROS JS:", erros[:8] if erros else "nenhum")
        await br.close()

asyncio.run(main())
