import asyncio
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def fps(pg, ms=2500):
    await pg.wait_for_timeout(ms)
    return await pg.evaluate("window.MOTO4.estado().fps")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="load")
        await pg.wait_for_timeout(3500)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2000)
        print("base (tudo ligado)      :", round(await fps(pg), 1))
        n = await pg.evaluate("""(()=>{var c=window.MOTO4.cena(),k=0,t=0;
          c.traverse(o=>{ if(o.isMesh||o.isInstancedMesh){k++;} });
          return k})()""")
        print("malhas na cena          :", n)
        await pg.evaluate("""(()=>{window.MOTO4.cena().traverse(o=>{ if(o.isInstancedMesh) o.visible=false })})()""")
        print("sem InstancedMesh       :", round(await fps(pg), 1))
        await pg.evaluate("""(()=>{window.MOTO4.cena().traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.width===600) o.visible=false })})()""")
        print("sem asfalto             :", round(await fps(pg), 1))
        await pg.evaluate("""(()=>{window.MOTO4.cena().traverse(o=>{ if(o.isMesh) o.visible=false })})()""")
        print("sem nenhuma malha       :", round(await fps(pg), 1))
        await b.close()

asyncio.run(main())
