import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=pf", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(9000)
        prev=None
        for i in range(5):
            d=await pg.evaluate("()=>MotorLab.sondaMotor()")
            if d:
                print("t+%d fila=%s pend=%s nQ=%s nPump=%s nVazios=%s fomes=%s blocos=%s ms=%.1f" % (
                    i, d['fila'], d['pendentes'], d['nQ'], d['nPump'], d['nVazios'], d['fomes'], d['blocos'], d['ms']))
                if prev: print("    delta 1s: nQ +%d nPump +%d nVazios +%d blocos +%d" % (d['nQ']-prev['nQ'], d['nPump']-prev['nPump'], d['nVazios']-prev['nVazios'], d['blocos']-prev['blocos']))
                prev=d
            await pg.wait_for_timeout(1000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("worklet:", json.dumps({k:e['stats'].get(k) for k in ('recebidos','played','descartados','emendas','queued','underruns')} if e['stats'] else None))
        await b.close()
asyncio.run(main())
