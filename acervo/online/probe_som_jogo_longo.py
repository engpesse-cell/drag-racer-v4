import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(9000)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(1500)
        await pg.keyboard.down("w")
        for i in range(5):
            await pg.wait_for_timeout(9000)
            st = await pg.evaluate("""(function(){try{var e=window.Som.estado();
              var m=MOTO4.estado();
              return {t:Math.round(performance.now()/1000), falha:e.falha, pronto:e.pronto, rodando:e.rodando,
                      blocos:e.blocos, nivel:e.nivel, rms:(window.Som.rms?window.Som.rms():null),
                      som:m.som, kmh:Math.round(m.kmh), rpm:Math.round(m.rpm), diag:e.diag};
            }catch(x){return 'ERRO '+x.message}})()""")
            print(json.dumps(st, ensure_ascii=False)[:520])
        await pg.keyboard.up("w")
        await b.close()

asyncio.run(main())
