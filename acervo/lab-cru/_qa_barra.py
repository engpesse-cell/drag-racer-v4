import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("console", lambda m: erros.append("CONSOLE " + m.text[:150]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=barra", wait_until="commit")
        amostras = []
        for i in range(26):
            try:
                st = await pg.evaluate("""() => { const e = document.getElementById('carga');
                    return e ? { off: e.classList.contains('off'),
                                 pct: (document.getElementById('carga-pct')||{}).textContent,
                                 fase: (document.getElementById('carga-fase')||{}).textContent } : null; }""")
                if st: amostras.append(st)
            except Exception:
                pass
            await pg.wait_for_timeout(350)
        print("BARRA:", json.dumps(amostras[::2], ensure_ascii=False))
        await pg.wait_for_timeout(3000)
        fin = await pg.evaluate("""() => ({ off: document.getElementById('carga').classList.contains('off'),
             som: MotorLab.estado().modo, modoAudio: MotorLab.modoAudio,
             carro: window.__lab.estado3d() })""")
        print("FINAL:", json.dumps(fin, ensure_ascii=False))
        print("ERROS", erros[:6])
        await pg.screenshot(path="/root/lab-cru/_print_barra.png")
        await b.close()

asyncio.run(main())
