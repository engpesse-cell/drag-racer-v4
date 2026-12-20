import asyncio
from playwright.async_api import async_playwright

Q = "za=-9&larg=4.6"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(f"http://127.0.0.1:8899/lab-camera.html?{Q}", wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__pronto===true", timeout=150000)

        def linha(tag, r):
            return (f"{tag:9s} carro={r['carroJogadorPct']:5.1f}% rival={r['rivalVisivelPct']:5.1f}% "
                    f"gap={r['gapTetoPx']:4d}px cyJ={r['centroJogPct'][1]:5.1f}% "
                    f"jogY={r['caixaJog'][1]}-{r['caixaJog'][3]} advY={r['caixaAdv'][1]}-{r['caixaAdv'][3]} "
                    f"invHud={r['invasaoHudPx']:.0f}px quadJ={int(r['jogDentroDoQuadro'])}quadA={int(r['advDentroDoQuadro'])}")

        # ANTES = a pose que estava no ar (cameras.js antes do patch)
        antes = await pg.evaluate("p=>window.__pose(p)",
            {"pos": [61.0, 8.6, 21.0], "alvo": [61.4, 0.9, -2.9], "fov": 15.48})
        print(linha("ANTES", antes))
        await pg.screenshot(path="/root/arrancada/_teste/shots/lado_antes.png")

        # DEPOIS = codigo real do cameras.js (__plano roda o Cameras.passo)
        depois = await pg.evaluate("n=>window.__plano(n,60)", "lado")
        print(linha("DEPOIS", depois))
        await pg.screenshot(path="/root/arrancada/_teste/shots/lado_depois.png")

        # em 4:3 e 4:5 (o fov tem de seguir a LARGURA, nao a altura)
        for w, h in ((1024, 768), (864, 1080)):
            pg2 = await b.new_page(viewport={"width": w, "height": h})
            await pg2.goto(f"http://127.0.0.1:8899/lab-camera.html?{Q}", wait_until="domcontentloaded", timeout=90000)
            await pg2.wait_for_function("window.__pronto===true", timeout=150000)
            r = await pg2.evaluate("n=>window.__plano(n,60)", "lado")
            print(linha(f"{w}x{h}", r))
            await pg2.screenshot(path=f"/root/arrancada/_teste/shots/lado_{w}x{h}.png")
        await b.close()

asyncio.run(main())
