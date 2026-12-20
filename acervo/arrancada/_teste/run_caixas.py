import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":900,"height":600})
        errs=[]
        pg.on("console", lambda m: errs.append(("console",m.type,m.text)) if m.type=="error" else None)
        pg.on("pageerror", lambda e: errs.append(("pageerror",str(e))))
        await pg.goto("http://127.0.0.1:8899/medir-modelos.html")
        try:
            await pg.wait_for_function("window.__caixas", timeout=45000)
        except Exception as e:
            print("TIMEOUT", e, errs)
        print(json.dumps(await pg.evaluate("window.__caixas||null"), indent=1))
        if errs: print("ERROS:", errs[:5])
        await b.close()

asyncio.run(main())
