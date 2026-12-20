import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for w, h, nome in [(678, 322, "_print_janela_dono"), (1440, 900, "_print_janela_grande")]:
            pg = await b.new_page(viewport={"width": w, "height": h})
            erros = []
            pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
            await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=qj%d" % w, wait_until="load")
            await pg.wait_for_timeout(4000)
            await pg.keyboard.press("KeyM")          # liga o som (gesto pelo teclado, igual ao dono)
            await pg.wait_for_timeout(11000)
            await pg.keyboard.down("Space")
            await pg.wait_for_timeout(2800)
            st = await pg.evaluate("""() => ({
                kmh: +(LabInercia.S.v*3.6).toFixed(0),
                rpm: Math.round(LabInercia.S.wMot*60/(2*Math.PI)),
                som: MotorLab.estado().modo, blocos: MotorLab.estado().blocos,
                barraVisivel: !document.getElementById('carga').classList.contains('off'),
                hud: !!document.querySelector('.hud-base'),
                gaveta: document.getElementById('lab-ctrl').classList.contains('aberto')})""")
            await pg.screenshot(path="/root/lab-cru/%s.png" % nome)
            await pg.keyboard.up("Space")
            print(nome, w, "x", h, json.dumps(st, ensure_ascii=False), "erros", erros[:3])
            await pg.close()
        await b.close()

asyncio.run(main())
