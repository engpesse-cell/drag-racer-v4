import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_lab-inercia/?qa=ui"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE " + m.text[:160]) if m.type == "error" else None)
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)
        print("ESTADO3D", await pg.evaluate("() => window.__lab.estado3d()"))
        # clique em RESET e acelera pelo teclado (caminho real do dono)
        await pg.click("#bt-reset")
        await pg.wait_for_timeout(300)
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(2500)
        meio = await pg.evaluate("""() => {
            const S = LabInercia.S;
            return {kmh:+(S.v*3.6).toFixed(1), rpm:Math.round(S.wMot*60/(2*Math.PI)), marcha:S.marcha,
                    hudMarcha:(document.querySelector('.hud-marcha')||{}).textContent,
                    hudDist:(document.querySelector('.hud-dist')||{}).textContent,
                    hudTempo:(document.querySelector('.hud-tempo')||{}).textContent,
                    nitro:(document.getElementById('r_nitro')||{}).textContent,
                    freio:(document.getElementById('r_emb')||{}).textContent};
        }""")
        print("EM ACELERACAO", json.dumps(meio, ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_qa_lab_acel.png")
        # freio: solta acelerador, segura B, mede parada
        await pg.keyboard.up("Space")
        kmh0 = await pg.evaluate("() => +(LabInercia.S.v*3.6).toFixed(1)")
        await pg.keyboard.down("KeyB")
        await pg.wait_for_timeout(1500)
        depois = await pg.evaluate("() => ({kmh:+(LabInercia.S.v*3.6).toFixed(1), freio:LabInercia.ent.freio, barr:(document.querySelector('.leit-linha.freio .hud-barra i')||{}).style ? document.querySelector('.leit-linha.freio .hud-barra i').style.width : null})")
        await pg.keyboard.up("KeyB")
        print("FREIO", json.dumps({"antes_kmh": kmh0, **depois}, ensure_ascii=False))
        # marcha pelo teclado
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(1200)
        await pg.keyboard.press("KeyE")
        await pg.wait_for_timeout(400)
        m = await pg.evaluate("() => ({marcha:LabInercia.S.marcha, hud:(document.querySelector('.hud-marcha')||{}).textContent})")
        print("TROCA E", json.dumps(m, ensure_ascii=False))
        # nitro
        await pg.keyboard.press("KeyN")
        await pg.wait_for_timeout(600)
        n = await pg.evaluate("() => ({nitroArmado:LabInercia.ent.nitro, nitroKg:+LabInercia.S.nitro.toFixed(2), ativo:LabInercia.S.nitroOn})")
        print("NITRO", json.dumps(n, ensure_ascii=False))
        await pg.keyboard.up("Space")
        await pg.screenshot(path="/root/lab-cru/_qa_lab_final.png")
        print("ERROS", erros[:8])
        await b.close()

asyncio.run(main())
