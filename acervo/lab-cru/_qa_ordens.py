import asyncio, base64, json, os
from playwright.async_api import async_playwright

OUT = "/root/lab-cru/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1400, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=ordens", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.click("#bt-som")
        await pg.wait_for_timeout(9000)
        print("SOM", json.dumps(await pg.evaluate("() => ({modo:MotorLab.estado().modo, modoAudio:MotorLab.modoAudio})"), ensure_ascii=False))

        # PCM CRU em rotações FIXAS: no neutro (marcha 0) o motor fica no alvo do som sem o carro andar
        for rpm in (900, 3000, 6000):
            await pg.evaluate("""(rpm) => {
                const L = LabInercia;
                L.reset();
                L.neutro();                       // marcha 0: nada de carga, só o motor girando
                L.S.wMot = rpm * 2 * Math.PI / 60;  // giro do motor direto, sem pneu no meio
                window.__rpmFixo = rpm;
            }""", rpm)
            # mantém o giro: o governador não segura em 3000/6000 sem pedal, então empurra
            await pg.evaluate("(rpm) => { window.__fixo = setInterval(() => { LabInercia.S.wMot = rpm * 2*Math.PI/60; }, 8); }", rpm)
            await pg.wait_for_timeout(2000)
            real = await pg.evaluate("() => ({alvo: window.__rpmFixo, sim: MotorLab.estado().rpmSim})")
            b64 = await pg.evaluate("(ms) => MotorLab.grava(ms)", 2500)
            if b64:
                nome = "ordem_%d" % rpm
                open(OUT + nome + ".webm", "wb").write(base64.b64decode(b64))
                print(nome, "bytes", os.path.getsize(OUT + nome + ".webm"), "rpm", json.dumps(real))
            await pg.evaluate("() => clearInterval(window.__fixo)")
        print("ERROS", erros[:5])
        await b.close()

asyncio.run(main())
