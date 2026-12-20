import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(9000)
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(12000)
        est = "() => { var m = MOTO4.estado(); return {kmh:Math.round(m.kmh), rpm:Math.round(m.rpm), marcha:m.marcha, emb:+m.emb.toFixed(2), som:m.som, quedou:m.quedou, aviso:m.aviso, corrida:m.corrida}; }"
        # 1) embreagem aberta + gas = motor sobe solto
        await pg.keyboard.down("Shift")
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(2500)
        print("A_embreagem_aberta", json.dumps(await pg.evaluate(est), ensure_ascii=False))
        # 2) solta embreagem: engata e anda
        await pg.keyboard.up("Shift")
        await pg.wait_for_timeout(3000)
        print("B_engatou", json.dumps(await pg.evaluate(est), ensure_ascii=False))
        # 3) troca para 2a e 3a com E
        for i in range(2):
            await pg.keyboard.press("e")
            await pg.wait_for_timeout(2200)
            print("C_troca%d" % (i + 2), json.dumps(await pg.evaluate(est), ensure_ascii=False))
        await pg.keyboard.up("w")
        for i in range(3):
            await pg.wait_for_timeout(9000)
            d = await pg.evaluate("(function(){try{var e=window.Som.estado();return {rodando:e.rodando,pronto:e.pronto,falha:e.falha,blocos:e.blocos,rms:(window.Som.rms?window.Som.rms():null),diag:e.diag};}catch(x){return 'ERRO '+x.message}})()")
            print("D_som", json.dumps(d, ensure_ascii=False)[:480])
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path="/tmp/m_final.png")
        e2 = await pg.evaluate("(function(){var e=window.Som.estado();var m=MOTO4.estado();return {som:m.som,rms:(window.Som.rms?window.Som.rms():null),kmh:Math.round(m.kmh),marcha:m.marcha,rpm:Math.round(m.rpm)};})()")
        print("E_final", json.dumps(e2, ensure_ascii=False))
        await pg.keyboard.up("w")
        await b.close()

asyncio.run(main())
