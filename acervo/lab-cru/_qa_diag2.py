import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1200, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.on("console", lambda m: errs.append("C:" + m.text[:150]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=diag2", wait_until="load")
        # 1) ANTES de qualquer gesto
        await pg.wait_for_timeout(1500)
        print("1) logo apos load:", json.dumps(await pg.evaluate("() => ({est: MotorLab.estado(), diag: MotorLab.diag()})"), ensure_ascii=False)[:500])
        # 2) espera o pre-boot terminar
        await pg.wait_for_timeout(9000)
        print("2) pre-boot:", json.dumps(await pg.evaluate("() => ({pronto: MotorLab.pronto, falhou: MotorLab.falhou, blocos: MotorLab.estado().blocos, ctx: MotorLab.estado().ctx})"), ensure_ascii=False))
        # 3) liga o som pelo teclado
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(6000)
        print("3) depois do M:", json.dumps(await pg.evaluate("() => ({pronto: MotorLab.pronto, blocos: MotorLab.estado().blocos, ctx: MotorLab.estado().ctx, queued: MotorLab.estado().queued, msBlock: MotorLab.estado().msBlock, falhou: MotorLab.falhou})"), ensure_ascii=False))
        # 4) acelera 3 s e mede blocos de novo
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(3000); await pg.keyboard.up("Space")
        print("4) acelerando:", json.dumps(await pg.evaluate("() => ({blocos: MotorLab.estado().blocos, rpmSim: MotorLab.estado().rpmSim, alvo: Math.round(LabInercia.S.rpmAlvo)})"), ensure_ascii=False))
        # 5) grava para provar que sai áudio
        import base64, os
        b64 = await pg.evaluate("() => MotorLab.grava(2000)")
        if b64:
            open("/root/lab-cru/_prova_som.webm", "wb").write(base64.b64decode(b64))
            print("5) gravou", os.path.getsize("/root/lab-cru/_prova_som.webm"), "bytes")
        print("ERROS", errs[:6])
        await b.close()

asyncio.run(main())
