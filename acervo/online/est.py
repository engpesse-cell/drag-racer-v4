import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
EJ = "() => ({pronto: window.__pronto || null, tela: (document.getElementById('carga-tela') || {}).textContent || null})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        er = []
        pg.on('pageerror', lambda e: er.append(str(e)[:200]))
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(150000)
        print(await pg.evaluate(EJ))
        print('erros', er[:3])
        await b.close()
asyncio.run(main())
