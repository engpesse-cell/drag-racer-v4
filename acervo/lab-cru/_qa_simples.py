import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        await pg.goto('https://bancada.listerfy.com.br/_lab-inercia/', wait_until='load')
        for _ in range(40):
            if (await pg.evaluate('()=>MotorLab.estado()'))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press('KeyM'); await pg.wait_for_timeout(9000)
        d=await pg.evaluate('()=>MotorLab.sondaMotor()')
        e=await pg.evaluate('()=>MotorLab.estado()')
        print('rpm do motor: %s | alvo: %s | blocos: %s | fomes: %s | ambiente padrao: bancada (segurando)' % (
            d.get('rpm'), d.get('alvo'), d.get('blocos'), e.get('underruns')))
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(1500)
        d2=await pg.evaluate('()=>MotorLab.sondaMotor()'); await pg.keyboard.up('Space')
        print('com pedal: rpm %s (alvo %s)' % (d2.get('rpm'), d2.get('alvo')))
        await nav.close()
asyncio.run(main())
