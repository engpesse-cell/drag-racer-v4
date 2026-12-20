import asyncio
from playwright.async_api import async_playwright
U='https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
J='() => ({carga: !!window.Carga, tela: !!document.getElementById("carga-tela"), '
J+='tut: !!window.Tutorial, passo: window.Tutorial ? !!(document.querySelector(".tut")) : null, pronto: !!window.__pronto, post: !!(window.Post && Post.ligado && Post.ligado()), '
J+='dano: !!window.Dano, def: window.__defeitos || null, '
J+='cams: (window.Cameras && Cameras.jogador) ? Cameras.jogador() : null, '
J+='aj: (window.Cameras && Cameras.ajuste) ? Cameras.ajuste() : null})'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page()
        er=[]
        pg.on("pageerror", lambda e: er.append(str(e)[:120]))
        await pg.goto(U, wait_until="load")
        await pg.wait_for_timeout(95000)
        print(await pg.evaluate(J))
        print("erros", er[:4])
        await pg.mouse.click(640,360)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='qa/11_exp.png', timeout=180000)
        print('FOTO')
        await b.close()
asyncio.run(main())
