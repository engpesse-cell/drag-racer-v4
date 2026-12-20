import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?c=corvette"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        logs = []
        pg.on("console", lambda m: logs.append(m.text[:180]))
        pg.on("pageerror", lambda e: logs.append("ERRO " + str(e)[:180]))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.wait_for_timeout(9000)
        out = {}
        out["som0"] = await pg.evaluate("typeof window.Som")
        await pg.click("#motoBtn")
        await pg.wait_for_timeout(2500)
        out["som1"] = await pg.evaluate("(function(){try{return window.Som?window.Som.estado():'sem Som'}catch(e){return 'ERRO '+e.message}})()")
        await pg.keyboard.down("w")
        await pg.wait_for_timeout(4000)
        out["som2"] = await pg.evaluate("(function(){try{var e=window.Som.estado();return {falha:e.falha,ctx:e.ctx,pronto:e.pronto,rodando:e.rodando,pela:e.pela,blocos:e.blocos,nivel:e.nivel,diag:e.diag}}catch(x){return 'ERRO '+x.message}})()")
        out["est"] = await pg.evaluate("(function(){var e=MOTO4.estado();return {som:e.som,emb:e.emb,kmh:Math.round(e.kmh),rpm:Math.round(e.rpm)}})()")
        await pg.keyboard.up("w")
        out["logs"] = [l for l in logs if 'som' in l.lower() or 'ERRO' in l or 'motor' in l.lower()][:12]
        print(json.dumps(out, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())
