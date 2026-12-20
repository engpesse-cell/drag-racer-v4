import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await nav.new_page(viewport={"width": 900, "height": 700})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:170]))
        pg.on("console", lambda m: errs.append("console:" + m.text[:120]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']:
                break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450, 300)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(8000)

        d = await pg.evaluate("()=>MotorLab.sondaMotor()")
        st = await pg.evaluate("()=>MotorLab.estado()")
        stats = st.get('stats') or {}
        print("1) lenta: rpm %s (alvo %s) | nivel de saida %s | blocos %s" % (
            d.get('rpm'), d.get('alvo'), stats.get('level'), st.get('blocos')))

        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(2000)
        d2 = await pg.evaluate("()=>MotorLab.sondaMotor()")
        await pg.keyboard.up("Space")
        print("2) com pedal por 2 s: rpm %s (alvo %s)" % (d2.get('rpm'), d2.get('alvo')))

        await pg.wait_for_timeout(2500)
        d3 = await pg.evaluate("()=>MotorLab.sondaMotor()")
        st3 = await pg.evaluate("()=>MotorLab.estado()")
        print("3) voltou para lenta: rpm %s | nivel %s | fomes %s | falhou %r" % (
            d3.get('rpm'), (st3.get('stats') or {}).get('level'), st3.get('underruns'), st3.get('falhou')))

        await pg.evaluate("()=>MotorLab.tick({rpm:0, pedal:0, carga:0, limite:9000})")
        await pg.wait_for_timeout(2000)
        d4 = await pg.evaluate("()=>MotorLab.sondaMotor()")
        print("4) tick com rpm 0 (o defeito que a revisao achou): rpm %s -> %s" % (
            d4.get('rpm'), "VIVO" if (d4.get('rpm') or 0) > 500 else "MORTO"))
        print("ERROS:", errs[:3])
        await nav.close()

asyncio.run(main())
