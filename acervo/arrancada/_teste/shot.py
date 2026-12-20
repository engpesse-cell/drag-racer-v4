import asyncio, json, sys, os
from playwright.async_api import async_playwright

# uso: python3 shot.py <plano|@arq.json> <saida.png> [x] [dxRival]
alvo = sys.argv[1]
saida = sys.argv[2] if len(sys.argv) > 2 else "/tmp/shot.png"
x = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
dx = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        errs=[]
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.goto("http://127.0.0.1:8899/lab-camera.html")
        await pg.wait_for_function("window.__pronto===true", timeout=60000)
        if alvo.startswith("@"):
            pose = json.load(open(alvo[1:]))
            r = await pg.evaluate("([p,x,dx])=>window.__varre([p],x,dx)[0].m", [pose, x, dx])
        else:
            r = await pg.evaluate("([n,x,dx])=>window.__varre([1].map(()=>({nome:n})),x,dx)", [alvo,x,dx]) if False else await pg.evaluate("([n,x,dx])=>{window.JOGO.carro.x=x;window.JOGO.rival.x=x+dx;return window.__plano(n,x,0,dx);}", [alvo,x,dx])
        await pg.screenshot(path=saida)
        print(json.dumps(r, ensure_ascii=False))
        if errs: print("ERROS", errs[:4])
        await b.close()

asyncio.run(main())
