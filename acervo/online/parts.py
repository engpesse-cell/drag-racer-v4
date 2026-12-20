import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
J = "() => { var out = []; window.__cena.traverse(function (o) {"
J += "if (!o.isMesh) return; var p = new THREE.Vector3(); o.getWorldPosition(p);"
J += "out.push([(o.name||'?'), Math.round(p.x*10)/10, Math.round(p.y*10)/10,"
J += "Math.round(p.z*10)/10, o.geometry.attributes.position.count]); });"
J += "return out.slice(0, 40); }"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(120000)
        for r in await pg.evaluate(J):
            print(r)
        await b.close()
asyncio.run(main())
