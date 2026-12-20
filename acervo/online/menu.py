import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(9000)
        try:
            await pg.get_by_text('ENTRAR', exact=False).first.click(timeout=15000)
        except Exception as e:
            print('click', str(e)[:60])
        await pg.wait_for_timeout(8000)
        await pg.screenshot(path='qa/31_menu.png')
        print('MENU', (await pg.evaluate("() => document.body.innerText")).replace('\n', ' | ')[:300])
        await b.close()
asyncio.run(main())
