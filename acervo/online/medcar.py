import asyncio
from playwright.async_api import async_playwright
U = 'https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari'
J = ("() => { var c = window.__carroJog; if (!c || !c.grupo) return { erro: 'sem carro' };"
     " c.grupo.updateMatrixWorld(true);"
     " var b = new THREE.Box3().setFromObject(c.grupo);"
     " var s = b.getSize(new THREE.Vector3());"
     " return { dim: [s.x, s.y, s.z].map(function (v) { return +v.toFixed(2); }),"
     " minY: +b.min.y.toFixed(2), rodas: c.rodas ? c.rodas.length : 0 }; }")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        er = []
        pg.on('pageerror', lambda e: er.append(str(e)[:150]))
        await pg.goto(U, wait_until='load')
        await pg.wait_for_timeout(120000)
        print(await pg.evaluate(J))
        print('erros', er[:3])
        await b.close()
asyncio.run(main())
