import asyncio, base64
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/_ferramenta/assenta-ferrari.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page()
        await pg.goto(U,wait_until='load')
        W="() => window.__r && (window.__r.base64 || window.__r.erro)"
        await pg.wait_for_function(W, timeout=240000)
        r=await pg.evaluate("() => window.__r")
        print(r.get('dim'), r.get('bytes'), r.get('erro'))
        if r.get('base64'):
            open('/var/www/bancada/models/ferrari-bom.glb','wb').write(
                base64.b64decode(r['base64']))
            print('salvo')
        await b.close()
asyncio.run(main())
