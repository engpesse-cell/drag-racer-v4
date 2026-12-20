import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width":900,"height":506})
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(50000)
        await pg.screenshot(path='/root/bancada-online/qa/2_jogo.png', timeout=180000)
        print('foto 2 ok')
        await pg.wait_for_function("() => { const d = document.getElementById('carga-tela'); return !d || d.textContent.indexOf('toque') >= 0; }", timeout=300000)
        await pg.screenshot(path='/root/bancada-online/qa/4_pronto.png', timeout=180000)
        print('foto 4 ok')
        await pg.mouse.click(450, 253)
        await pg.wait_for_timeout(5000)
        await pg.screenshot(path='/root/bancada-online/qa/5_jogo.png', timeout=240000)
        print('foto 5 ok')
        r = await pg.evaluate("()=>{const c=window.__carroJog,T=window.THREE;const p=c.grupo.getWorldPosition(new T.Vector3());p.x+=0.95;p.y+=0.55;return window.Dano.amassa(c.grupo,p,0.7,0.09);}")
        print(r)
        await pg.wait_for_timeout(2000)
        await pg.screenshot(path='/root/bancada-online/qa/3_amassado.png', timeout=180000)
        print('foto 3 ok')
        await b.close()
asyncio.run(main())
