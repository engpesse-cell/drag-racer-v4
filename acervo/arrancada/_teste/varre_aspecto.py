import asyncio
from playwright.async_api import async_playwright

VPS = [(1280, 720, "16:9 desktop"), (1280, 800, "16:10"), (1280, 640, "2:1"),
       (1280, 590, "19,5:9 celular"), (1280, 549, "21:9"), (960, 720, "4:3")]


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        print(f"{'formato':16s} {'WxH':>9s} {'fov':>5s} {'larg%':>6s} {'gap':>5s} {'tetoRival':>9s} {'rodasJog':>9s} {'HUDbase':>7s}  boxes")
        for w, h, nome in VPS:
            pg = await b.new_page(viewport={"width": w, "height": h})
            await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
            await pg.wait_for_function("window.__pronto===true", timeout=180000)
            r = await pg.evaluate("()=>window.__plano('lado')")
            base = 0.70 * h
            bj, ba = r["caixaJog"], r["caixaAdv"]
            cabe = (ba[1] >= 0 and bj[3] <= base)
            print(f"{nome:16s} {w}x{h:<5d} {r['fov']:5.1f} {r['carroJogadorPct']:6.1f} {r['gapTetoPx']:5d} "
                  f"{ba[1]:9d} {bj[3]:9d} {base:7.0f}  {bj}/{ba} {'OK' if cabe else 'QUEBRA'}")
            await pg.close()
        await b.close()

asyncio.run(main())
