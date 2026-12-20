import asyncio, time, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1440, "height": 800})
        msgs, errs = [], []
        pg.on("console", lambda m: msgs.append(f"{m.type}: {m.text[:160]}"))
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        t0 = time.time()
        await pg.goto("https://bancada.listerfy.com.br/", wait_until="domcontentloaded", timeout=30000)
        print(f"goto ok em {time.time()-t0:.1f}s")
        for s in (6, 12):
            await asyncio.sleep(6 if s == 6 else 6)
            st = await pg.evaluate("""() => ({
                three: typeof window.THREE, jogo: typeof window.__jogo,
                tela: document.querySelector('[data-tela]')?.dataset.tela || (document.body.dataset.tela||'?'),
                visivel: [...document.querySelectorAll('body *')].filter(e=>e.offsetParent!==null).length,
                botao: [...document.querySelectorAll('button,input,.btn')].map(e=>e.textContent.trim()||e.placeholder).filter(Boolean).slice(0,6)
            })""")
            print(f"+{time.time()-t0:.0f}s {json.dumps(st, ensure_ascii=False)}")
        print("ERROS:", errs[:5] or "nenhum")
        print("CONSOLE:", msgs[-6:] or "vazio")
        await b.close()

asyncio.run(main())
