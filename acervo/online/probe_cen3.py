import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=cen3"

async def clicaTexto(pg, re, n=1):
    return await pg.evaluate("""(args) => {
      const [re, n] = args; const rx = new RegExp(re, 'i');
      const els = [...document.querySelectorAll('button,a,div,span,li')]
        .filter(e => e.children.length === 0 && rx.test((e.textContent||'').trim()));
      let c = 0;
      els.slice(0, n).forEach(e => { const t = e.closest('button,a,li,[role=button]') || e; t.click(); c++; });
      return {achou: els.length, clic: c};
    }""", [re, n])

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:180]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:180]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(3000)
        await pg.evaluate("() => window.Jogo && Jogo.carrega()")
        await pg.wait_for_timeout(15000)
        print("1 capa", await clicaTexto(pg, "^ENTRAR$"))
        await pg.wait_for_timeout(3000)
        print("2 pista", await clicaTexto(pg, "^PISTA$"))
        await pg.wait_for_timeout(4000)
        print("3 busa", await clicaTexto(pg, "hayabusa|busa", 2))
        await pg.wait_for_timeout(2500)
        print("4 largar", await clicaTexto(pg, "LARGAR|JOGAR|CORRER|INICIAR|PRONTO"))
        await pg.wait_for_timeout(4000)
        st = await pg.evaluate("() => window.__jogo ? __jogo.estado().estado : null")
        cfg = await pg.evaluate("() => window.__jogo ? __jogo.estado().cfg : null")
        await pg.screenshot(path="/tmp/cen3.png", timeout=90000)
        print("estado", st, "cfg", json.dumps(cfg))
        for l in logs:
            if any(k in l for k in ["cenario", "ERR", "BATEU"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
