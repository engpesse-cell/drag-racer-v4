import asyncio, json, os
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        try:
            await pg.wait_for_function("window.__rodasGabPivo && window.__rodasGabPivo.feitas", timeout=240000)
        except Exception as e:
            print("TIMEOUT", e)
        await pg.wait_for_timeout(4000)
        # acelera para as rodas girarem e amostra o quaternion de um pivo em dois instantes
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(2500)
        amostra = await pg.evaluate("""async () => {
            const q = () => (window.__pivosObj||[]).map(o => o.quaternion.toArray().map(v=>+v.toFixed(4)));
            const a = q();
            await new Promise(r => setTimeout(r, 1200));
            const b = q();
            return {antes: a, depois: b};
        }""")
        estado = await pg.evaluate("""() => ({
            gabPivo: window.__rodasGabPivo || null,
            gabarito: window.__rodasGabarito || null,
            totalPivos: (window.__rodasPivo||{}).total,
            nomes: (window.__rodasPivo||{}).nomes,
            susp: window.__suspUlt || null,
            suspCfg: (window.__susp||{}).jog || null,
            geo: window.__geoRoda || null,
            medida: window.__medidaRodas || null,
            caidas: window.__pecasCaidas
        })""")
        print(json.dumps({"estado": estado, "giro": amostra}, indent=1)[:3000])
        await b.close()

asyncio.run(main())
