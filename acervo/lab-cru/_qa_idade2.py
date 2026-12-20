import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(7000)
        for i in range(5):
            await pg.keyboard.down("Space"); await pg.wait_for_timeout(600); await pg.keyboard.up("Space")
            await pg.wait_for_timeout(600)
            d=await pg.evaluate("()=>MotorLab.sondaMotor()")
            e=await pg.evaluate("()=>MotorLab.estado()")
            print("ciclo %d | idade tick: agora %s ms media %s ms MAX %s ms | lead aplicado %s | fila %s | fomes %s | latencia dev base %s + saida %s ms" % (
                i+1, d.get('idadeTickMs'), d.get('idadeTickMediaMs'), d.get('idadeTickMaxMs'), d.get('leadAplicado'),
                e.get('queued'), e.get('underruns'), e.get('baseLatenciaMs'), e.get('saidaLatenciaMs')))
        print("selo:", await pg.evaluate("()=>document.getElementById('som-saude').textContent"))
        print("maquina:", json.dumps(await pg.evaluate("()=>MotorLab.maquina()"), ensure_ascii=False))
        await nav.close()
asyncio.run(main())
