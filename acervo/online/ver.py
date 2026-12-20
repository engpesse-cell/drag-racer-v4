import asyncio, sys
from playwright.async_api import async_playwright
M = sys.argv[1] if len(sys.argv) > 1 else 'ferrari.glb'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'qa/40_ver.png'
U = 'https://bancada.listerfy.com.br/_ferramenta/ver.html?m=' + M
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1100, 'height': 700})
        er = []
        pg.on('pageerror', lambda e: er.append(str(e)[:120]))
        pg.on('console', lambda m: er.append('C:' + m.text[:120]))
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(25000)
        print('erros', er[-3:])
        await pg.screenshot(path=OUT, timeout=120000)
        await b.close()
asyncio.run(main())
