import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader'])
        pg=await b.new_page()
        await pg.goto(U,wait_until='domcontentloaded')
        await pg.wait_for_timeout(6000)
        print(await pg.evaluate('() => ({rev: window.THREE && THREE.REVISION, exp: !!(window.THREE && THREE.WebGLRenderer), comp: typeof window.EffectComposer})'))
        await b.close()
asyncio.run(m())
