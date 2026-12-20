import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":1280,"height":800})
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=diagaud", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.mouse.click(640,400); await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(9000)
        for i in range(6):
            e=await pg.evaluate("()=>MotorLab.estado()")
            s=e['stats'] or {}
            print("t+%ds queued=%-2s receb=%-6s played=%-6s descart=%-4s emendas=%-6s ratio=%s srcRate=%s lenUlt=%s blocosW=%s msB=%s" % (
                i*1.0, e['queued'], s.get('recebidos'), s.get('played'), s.get('descartados'),
                s.get('emendas'), s.get('ratio'), s.get('srcRate'), s.get('lenUltimo'), e['blocos'], e['msBlock']))
            await pg.wait_for_timeout(1000)
        await b.close()
asyncio.run(main())
