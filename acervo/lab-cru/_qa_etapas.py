import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg=await nav.new_page(viewport={'width':900,'height':700})
        await pg.goto('https://bancada.listerfy.com.br/_lab-inercia/', wait_until='load')
        for _ in range(40):
            if (await pg.evaluate('()=>MotorLab.estado()'))['pronto']: break
            await pg.wait_for_timeout(500)
        d=await pg.evaluate('()=>MotorLab.estado()')
        print('rpm boot:', d.get('rpmSim'), '| etapas:', (d.get('diag') or {}).get('rpmEtapas'), '| partida:', (d.get('diag') or {}).get('rpmNaPartida'))
        await nav.close()
asyncio.run(main())
