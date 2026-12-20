import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE " + m.text[:160]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=final", wait_until="load")
        await pg.wait_for_timeout(6000)

        # 1) som: clique real (gesto) e prova de blocos de áudio
        await pg.click("#bt-som")
        await pg.wait_for_timeout(7000)
        som = await pg.evaluate("""() => ({
            pronto: !!(window.__lab && window.__lab.som.pronto),
            erro: (window.__lab && window.__lab.som.erro) || '',
            estado: window.MotorLab ? MotorLab.estado() : null })""")
        print("SOM", json.dumps(som, ensure_ascii=False))

        # 2) burnout visual: freio + acelerador (B + espaço), prova de fumaça e patinagem
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("KeyB")
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(2500)
        burn = await pg.evaluate("""() => ({kmh:+(LabInercia.S.v*3.6).toFixed(1),
            rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI)), slip:+LabInercia.S.slip.toFixed(2),
            temp:Math.round(LabInercia.S.temp), fumo:(window.__lab && window.__lab.fumaca) || null,
            freioBar:(document.querySelector('.leit-linha.freio .hud-barra i')||{}).style.width})""")
        print("BURNOUT", json.dumps(burn, ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_qa_burnout.png")
        await pg.keyboard.up("Space"); await pg.keyboard.up("KeyB")

        # 3) largada limpa e screenshot com o carro em movimento
        await pg.click("#bt-reset"); await pg.wait_for_timeout(200)
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(3000)
        acel = await pg.evaluate("""() => ({kmh:+(LabInercia.S.v*3.6).toFixed(1),
            rpm:Math.round(LabInercia.S.wMot*60/(2*Math.PI)), marcha:LabInercia.S.marcha,
            theta:+(LabInercia.S.theta*57.3).toFixed(2),
            hudTempo:(document.querySelector('.hud-tempo')||{}).textContent,
            hudVel:(document.querySelector('.hud-rel.pequeno')||{}).textContent})""")
        print("ACELERACAO", json.dumps(acel, ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_qa_final.png")
        await pg.keyboard.up("Space")

        # 4) HUD: nitro ativo e troca de marcha pela borboleta
        await pg.keyboard.press("KeyN")
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(700)
        await pg.keyboard.press("KeyE"); await pg.wait_for_timeout(600)
        nit = await pg.evaluate("""() => ({marcha:LabInercia.S.marcha, nitroOn:LabInercia.S.nitroOn,
            nitroKg:+LabInercia.S.nitro.toFixed(2),
            nitroTxt:(document.querySelector('.leit-linha.nitro .leit-rot b')||{}).textContent})""")
        print("NITRO+MARCHA", json.dumps(nit, ensure_ascii=False))
        await pg.keyboard.up("Space")
        print("ERROS", erros[:6])
        await b.close()

asyncio.run(main())
