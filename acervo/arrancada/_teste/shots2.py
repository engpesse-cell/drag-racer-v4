import asyncio, json, sys
from playwright.async_api import async_playwright

CFG = json.load(open(sys.argv[1]))   # [{nome,pos,alvo,fov,zj,za,larg}]
TAG = sys.argv[2] if len(sys.argv) > 2 else "s"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        for i,c in enumerate(CFG):
            r = await pg.evaluate("c=>window.__poseSet(c,c.zj,c.za,c.larg)", c)
            f = f"/tmp/{TAG}{i}.png"
            await pg.screenshot(path=f)
            print(f"{f} jog={r['carroJogadorPct']}% rival={r['rivalVisivelPct']}% gapTeto={r['gapTetoPx']}px cx={r['centroJogPct'][0]} cy={r['centroJogPct'][1]} vazio={r['vazioDireitaPct']}%  {c['nome']}")
        await b.close()
asyncio.run(main())
