import asyncio, json
from playwright.async_api import async_playwright

OUT = "/tmp/game"

async def estado(pg):
    return await pg.evaluate("window.__jogo.estado()")

async def shot(pg, nome):
    await pg.screenshot(path=f"{OUT}_{nome}.png")
    st = await estado(pg)
    c = st.get('carro') or {}
    print(f"{nome:16s} {st['estado']:8s} cam={st['camera']:10s} x={c.get('x','-'):>8} v={c.get('v','-'):>7} "
          f"m={c.get('marcha','-')} rpm={c.get('rpm','-')} fps={st['fps']}")
    return st

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox","--mute-audio"])
        pg = await b.new_page(viewport={"width":960,"height":540})
        errs = []
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:200]))
        await pg.goto("http://127.0.0.1:8899/index.html")
        await pg.wait_for_function("window.__jogo !== undefined", timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.click("#bt-entrar")
        await pg.wait_for_timeout(2000)
        await shot(pg, "0_garagem")
        await pg.click(".gar-card")
        await pg.wait_for_timeout(2500)
        await shot(pg, "1_largada")
        await pg.evaluate("window.__jogo.gas(true)")
        # observa 3 s cobrindo o verde e o take
        t0 = 0
        for i in range(14):
            await pg.wait_for_timeout(250)
            t0 += 250
            st = await shot(pg, f"2_t{t0}")
            if st['estado'] == 'corrida' and st['carro'] and st['carro']['x'] > 40:
                break
        # alta velocidade
        for i in range(60):
            st = await estado(pg)
            if st['carro'] and st['carro']['v'] > 55: break
            await pg.wait_for_timeout(200)
        await shot(pg, "3_velocidade")
        for i in range(60):
            st = await estado(pg)
            if st['carro'] and st['carro']['x'] > st['dist'] - 62: break
            await pg.wait_for_timeout(150)
        await shot(pg, "4_chegada_a")
        await pg.wait_for_timeout(350)
        await shot(pg, "4_chegada_b")
        await pg.wait_for_timeout(500)
        await shot(pg, "4_chegada_c")
        print("ERROS:", errs[:5])
        await b.close()
asyncio.run(main())
