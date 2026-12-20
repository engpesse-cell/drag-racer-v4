import asyncio, json
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

POSES = {
    "atual": "plano:lado",
    "h14_ay-0.5": {"pos": [1.0, 14.0, 22.0], "alvo": [1.4, -0.5, -2.9], "fov": 15.5},
    "h14_ay-1.0": {"pos": [1.0, 14.0, 22.0], "alvo": [1.4, -1.0, -2.9], "fov": 15.5},
    "h11_ay-0.9": {"pos": [1.0, 11.0, 22.0], "alvo": [1.4, -0.9, -2.9], "fov": 15.5},
}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html?za=-9&larg=4.6")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        res = {}
        for nome, pose in POSES.items():
            if pose == "plano:lado":
                m = await pg.evaluate("()=>window.__plano('lado')")
            else:
                pose2 = dict(pose); pose2["carX"] = 0
                m = await pg.evaluate("p=>window.__poseSet(p,0,-9,4.6)", pose2)
            await pg.wait_for_timeout(120)
            path = f"/tmp/f_{nome}.png"
            await pg.screenshot(path=path)
            im = Image.open(path).convert("RGB")
            d = ImageDraw.Draw(im)
            d.line([(0, 89), (1280, 89)], fill=(255, 0, 0), width=2)
            d.line([(0, 504), (1280, 504)], fill=(255, 0, 0), width=2)
            # caixas medidas
            for box, cor in ((m.get("caixaJog"), (0, 255, 0)), (m.get("caixaAdv"), (0, 180, 255))):
                if box:
                    d.rectangle(box, outline=cor, width=3)
            im.save(path)
            res[nome] = {k: m.get(k) for k in ("gapTetoPx", "carroJogadorPct", "rivalVisivelPct", "caixaJog", "caixaAdv", "invasaoHudPx")}
            print(nome, json.dumps(res[nome]))
        await b.close()

asyncio.run(main())
