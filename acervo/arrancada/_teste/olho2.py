import asyncio
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

CASOS = [((1280, 720), "/tmp/f_16x9.png"), ((1280, 590), "/tmp/f_195x9.png")]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        for (w, h), caminho in CASOS:
            pg = await b.new_page(viewport={"width": w, "height": h})
            await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
            await pg.wait_for_function("window.__pronto===true", timeout=180000)
            r = await pg.evaluate("()=>window.__plano('lado')")
            await pg.wait_for_timeout(150)
            await pg.screenshot(path=caminho)
            im = Image.open(caminho).convert("RGB")
            d = ImageDraw.Draw(im)
            d.line([(0, 0.124 * h), (w, 0.124 * h)], fill=(255, 0, 0), width=2)
            d.line([(0, 0.70 * h), (w, 0.70 * h)], fill=(255, 0, 0), width=2)
            d.rectangle(r["caixaJog"], outline=(0, 255, 0), width=3)
            d.rectangle(r["caixaAdv"], outline=(0, 180, 255), width=3)
            im.save(caminho)
            print(caminho, "gap", r["gapTetoPx"], "larg", r["carroJogadorPct"], "boxes", r["caixaJog"], r["caixaAdv"])
            await pg.close()
        await b.close()

asyncio.run(main())
