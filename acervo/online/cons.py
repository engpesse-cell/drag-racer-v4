import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        log = []
        pg.on('console', lambda m: log.append(m.type + ': ' + m.text[:180]))
        pg.on('pageerror', lambda e: log.append('ERRO: ' + str(e)[:180]))
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(120000)
        for l in log:
            if 'MONTAGL' in l or 'RODAS' in l or 'ERRO' in l or 'error' in l:
                print(l)
        await b.close()
asyncio.run(main())
