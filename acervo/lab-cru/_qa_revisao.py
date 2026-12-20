import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await nav.new_page(viewport={"width": 900, "height": 700})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:170]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']:
                break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450, 300)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(8000)

        d = await pg.evaluate("()=>MotorLab.sondaMotor()")
        print("1) lenta normal: rpm %s (alvo %s)" % (d.get('rpm'), d.get('alvo')))

        # TENTA MATAR: manda alvo 0 pelo canal de tick (era o defeito que achei na revisao)
        await pg.evaluate("()=>{ // injeta tick com rpm 0 direto pelo caminho normal\n"
                          "  const orig = MotorLab.tick; let n = 0;\n"
                          "  window.__tick0 = setInterval(()=>{ orig({rpm:0, pedal:0, carga:0, limite:9000}); }, 20); }")
        await pg.wait_for_timeout(2500)
        d2 = await pg.evaluate("()=>MotorLab.sondaMotor()")
        print("2) DEPOIS de mandar alvo 0 por 2,5 s: rpm %s (alvo %s) -> %s" % (
            d2.get('rpm'), d2.get('alvo'), "VIVO (piso funcionou)" if (d2.get('rpm') or 0) > 500 else "MORTO"))
        await pg.evaluate("()=>clearInterval(window.__tick0)")

        # SONDA de diagnostico nao pode deixar o motor morto
        await pg.evaluate("()=>MotorLab.natural({thr:0.06, cargas:[30]})")
        await pg.wait_for_timeout(2500)
        d3 = await pg.evaluate("()=>MotorLab.sondaMotor()")
        print("3) DEPOIS da sonda 'natural' (que solta o dyno): rpm %s -> %s" % (
            d3.get('rpm'), "VIVO" if (d3.get('rpm') or 0) > 500 else "MORTO"))

        st = await pg.evaluate("()=>MotorLab.estado()")
        stats = st.get('stats') or {}
        print("4) nivel de saida do worklet: %s (0 = mudo) | fomes %s | descartados %s" % (
            stats.get('level'), st.get('underruns'), stats.get('descartados')))
        print("ERROS:", errs[:3])
        await nav.close()

asyncio.run(main())
