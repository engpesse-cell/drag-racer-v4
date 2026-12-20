import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page()
        er=[]
        pg.on("pageerror", lambda e: er.append(str(e)[:120]))
        await pg.goto(U,wait_until="load")
        await pg.wait_for_timeout(60000)
        print(await pg.evaluate("() => ({D: typeof window.Defeitos, d: window.__defeitos||null})"), er[:3])
        await b.close()
asyncio.run(main())
