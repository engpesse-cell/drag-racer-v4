import asyncio, base64
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/_ferramenta/assenta-ferrari.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        er = []
        pg.on('pageerror', lambda e: er.append(str(e)[:150]))
        await pg.goto(U, wait_until='load')
        W1 = "() => window.__r && (window.__r.dim || window.__r.erro)"
        await pg.wait_for_function(W1, timeout=240000)
        print('DIM', await pg.evaluate("() => window.__r.dim"))
        W2 = "() => window.__r.base64 || window.__r.erro"
        await pg.wait_for_function(W2, timeout=420000)
        r = await pg.evaluate("() => window.__r")
        print('bytes', r.get('bytes'), 'b64', len(r.get('base64') or ''), 'erro', r.get('erro'), er[:3])
        if r.get('base64'):
            open('/var/www/bancada/models/ferrari-bom.glb', 'wb').write(
                base64.b64decode(r['base64']))
            print('salvo')
        await b.close()
asyncio.run(main())
