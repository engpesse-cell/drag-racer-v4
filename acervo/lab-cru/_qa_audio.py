import asyncio, base64, json, os
from playwright.async_api import async_playwright

OUT = "/root/lab-cru/"

async def grava(pg, ms, nome):
    b64 = await pg.evaluate("(ms) => MotorLab.grava(ms)", ms)
    if not b64:
        print("VAZIO", nome); return None
    p = OUT + nome + ".webm"
    open(p, "wb").write(base64.b64decode(b64))
    print(nome, os.path.getsize(p), "bytes")
    return p

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=audio", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som")
        await pg.wait_for_timeout(9000)
        print("ESTADO", json.dumps(await pg.evaluate("() => ({modo: MotorLab.estado().modo, modoAudio: MotorLab.modoAudio, blocos: MotorLab.estado().blocos, falhou: MotorLab.estado().falhou})"), ensure_ascii=False))

        # 1) marcha lenta
        await pg.evaluate("() => LabInercia.reset()")
        await pg.wait_for_timeout(2500)
        await grava(pg, 3000, "som_lenta_notebook")

        # 2) carga (4.000 rpm)
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        rpm = await pg.evaluate("() => ({alvo: LabInercia.S.rpmAlvo|0, sim: MotorLab.estado().rpmSim|0})")
        print("RPM", json.dumps(rpm))
        await grava(pg, 3000, "som_carga_notebook")
        await pg.keyboard.up("Space")

        # 3) mesmo trecho no modo cru (fone) para comparar
        await pg.evaluate("() => MotorLab.setModoAudio('fone')")
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(2500)
        await grava(pg, 3000, "som_carga_fone")
        await pg.keyboard.up("Space")
        print("ERROS", erros[:5])
        await b.close()

asyncio.run(main())
