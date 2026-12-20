import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:140]))
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)

        await pg.click("#motoBtn")            # gesto real, como o do dono
        await pg.wait_for_timeout(4000)
        print("Som:", await pg.evaluate("(()=>{try{return typeof window.Som}catch(e){return 'erro'}})()"))
        print("ctx:", await pg.evaluate("(()=>{try{return window.Som.contexto?window.Som.contexto.state:'sem ctx'}catch(e){return 'erro'}})()"))
        print("pronto:", await pg.evaluate("(()=>{try{return window.Som.pronto}catch(e){return false}})()"))
        print("falha:", await pg.evaluate("(()=>{try{return window.Som.falha}catch(e){return 'erro:'+e.message}})()"))
        print("pela:", await pg.evaluate("(()=>{try{return window.Som.pela}catch(e){return '-'}})()"))

        gas = pg.locator("[aria-label=GAS]")
        box = await gas.bounding_box()
        await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        await pg.mouse.down()
        print("t  kmh  rpm  rms")
        for i in range(10):
            await pg.wait_for_timeout(400)
            e = await pg.evaluate("window.MOTO4.estado()")
            r = await pg.evaluate("(()=>{try{return window.Som.rms()}catch(e){return 'x'}})()")
            print((round((i+1)*0.4,1), e["kmh"], e["rpm"], r))
        await pg.mouse.up()
        print("som estado:", (await pg.evaluate("window.MOTO4.estado()"))["som"])
        print("falha fim:", await pg.evaluate("(()=>{try{return window.Som.falha}catch(e){return '-'}})()"))
        print("erros:", erros[:3])
        await b.close()

asyncio.run(main())
