import asyncio, os
from playwright.async_api import async_playwright
async def main():
    os.environ['PULSE_SERVER']='unix:/tmp/pulse-rt/pulse/native'
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required","--audio-output-channels=2"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=rt", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(8000)
        a=await pg.evaluate("()=>MotorLab.estado()"); sa=a['stats'] or {}
        await pg.wait_for_timeout(4000)
        c=await pg.evaluate("()=>MotorLab.estado()"); sc=c['stats'] or {}
        print("ctx state:", a['ctx'], "| 4 s de audio real:")
        print("  novos blocos tocados: %s (consumo real: %.1f/s | precisa %.1f/s)" % (sc.get('played',0)-sa.get('played',0), (sc.get('played',0)-sa.get('played',0))/4.0, 44100/c['blocoMotor']))
        print("  recebidos %+.0f | descartados %+.0f | underruns %+.0f | fila agora %s | latencia %s ms" % (
            sc.get('recebidos',0)-sa.get('recebidos',0), sc.get('descartados',0)-sa.get('descartados',0),
            sc.get('underruns',0)-sa.get('underruns',0), c['queued'], c['latenciaMs']))
        await b.close()
asyncio.run(main())
