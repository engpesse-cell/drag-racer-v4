import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=cen2"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:180]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:180]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(4000)
        await pg.evaluate("() => window.Jogo && Jogo.carrega()")
        await pg.wait_for_timeout(16000)
        # MENU -> PISTA
        await pg.evaluate("""() => {
          const t = [...document.querySelectorAll('*')].find(e => e.children.length===0 && /^PISTA$/i.test(e.textContent.trim()));
          if (t) (t.closest('button,a,div[role]')||t).click();
        }""")
        await pg.wait_for_timeout(4000)
        # escolhe a Hayabusa na lista da pre-corrida
        r = await pg.evaluate("""() => {
          const alvo = [...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /hayabusa|busa/i.test(e.textContent));
          let clic = 0;
          alvo.slice(0,2).forEach(e=>{ const c=e.closest('button,a,li,div'); if(c){c.click(); clic++;} });
          return {achou: alvo.length, clic};
        }""")
        await pg.wait_for_timeout(3000)
        # tenta LARGAR/JOGAR
        await pg.evaluate("""() => {
          const b=[...document.querySelectorAll('button,a')].find(x=>/LARGAR|JOGAR|CORRER|INICIAR/i.test(x.textContent));
          if (b) b.click();
        }""")
        await pg.wait_for_timeout(5000)
        st = await pg.evaluate("() => window.__jogo ? __jogo.estado().estado : null")
        await pg.screenshot(path="/tmp/cen2.png", timeout=90000)
        print("R", json.dumps(r), "estado", st)
        for l in logs:
            if any(k in l for k in ["cenario", "ERR", "MONTAGL", "RODAS"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
