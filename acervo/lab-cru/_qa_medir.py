import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required",
                                          "--enable-features=download-bubble"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        pg = await ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE " + m.text[:160]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=medir", wait_until="load")
        await pg.wait_for_timeout(4000)

        # estado vivo ANTES (para provar que medir não mexe no carro)
        await pg.click("#bt-reset")
        await pg.keyboard.down("Space"); await pg.wait_for_timeout(1200); await pg.keyboard.up("Space")
        antes = await pg.evaluate("() => ({kmh:+(LabInercia.S.v*3.6).toFixed(1), marcha:LabInercia.S.marcha, t:+LabInercia.S.t.toFixed(2)})")

        t0 = asyncio.get_event_loop().time()
        await pg.click("#bt-medir")
        await pg.wait_for_timeout(4000)
        dur = asyncio.get_event_loop().time() - t0
        res = await pg.evaluate("() => window.__lab.resultados()")
        depois = await pg.evaluate("() => ({kmh:+(LabInercia.S.v*3.6).toFixed(1), marcha:LabInercia.S.marcha, t:+LabInercia.S.t.toFixed(2)})")
        print("MEDIDO em %.2fs" % dur, json.dumps(res, ensure_ascii=False))
        print("ESTADO VIVO antes", json.dumps(antes), "depois", json.dumps(depois))
        tabela = await pg.evaluate("() => (document.getElementById('lab-medidas')||{}).textContent")
        print("TABELA NA TELA:", tabela)
        await pg.screenshot(path="/root/lab-cru/_print_lab_medido.png")

        # download do log
        async with pg.expect_download() as dl:
            await pg.click("#bt-log")
        d = await dl.value
        path = "/root/lab-cru/_lab_inercia_log.json"
        await d.save_as(path)
        import os
        j = json.load(open(path))
        print("LOG", d.suggested_filename, os.path.getsize(path), "bytes · chaves:", list(j.keys()))
        print("LOG medidas:", json.dumps(j["medidas"], ensure_ascii=False))
        print("ERROS", erros[:6])
        await b.close()

asyncio.run(main())
