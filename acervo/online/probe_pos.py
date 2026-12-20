import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader'])
        pg=await b.new_page(viewport={'width':1280,'height':720})
        erros=[]
        pg.on('pageerror', lambda e: erros.append(str(e)[:120]))
        await pg.goto(U,wait_until='domcontentloaded')
        await pg.wait_for_timeout(60000)
        r=await pg.evaluate('() => ({ligado: !!(window.Post&&Post.ligado()), erro: window.__postErro||null, pronto: window.__pronto||null})')
        print('POST', r)
        print('ERROS', erros[:3])
        await pg.screenshot(path='/root/bancada-online/qa/luz_gamer.png', timeout=150000)
        await b.close()
asyncio.run(m())
