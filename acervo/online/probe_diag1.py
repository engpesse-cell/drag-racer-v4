import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=ferrari&pista=rota66&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 1100, "height": 640})
        pg = await ctx.new_page()
        pg.on("console", lambda m: logs.append("%s: %s" % (m.type, m.text[:180])))
        pg.on("pageerror", lambda e: logs.append("PAGEERROR: %s" % str(e)[:180]))
        pg.on("requestfailed", lambda r: logs.append("REQFAIL: %s %s" % (r.url[-70:], r.failure)))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
        await pg.wait_for_timeout(20000)
        d = await pg.evaluate("""() => {
          const g = document.getElementById('carregando');
          const j = window.__jogo || {};
          return {
            pediuJogo: !!window.__pediuJogo,
            iniciado: !!window.__jogoIniciado,
            chavesJogo: Object.keys(j).slice(0,25),
            carregando: g ? {txt: (g.innerText||'').slice(0,120), vis: getComputedStyle(g).display, op: getComputedStyle(g).opacity} : null,
            telas: [...document.querySelectorAll('[id]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}).map(e=>e.id).slice(0,25),
            estado: (j.estado ? j.estado() : null) && {e: j.estado().estado, fps: j.estado().fps, carroId: j.estado().carroId},
            temCanvas: !!document.querySelector('canvas'),
            canvasTam: (function(){const c=document.querySelector('canvas'); return c?[c.width,c.height]:null})(),
            ultimoErro: window.__ultimoErro || null
          };
        }""")
        print(json.dumps(d, indent=1)[:2500])
        print("---- CONSOLE (%d) ----" % len(logs))
        for l in logs[-25:]:
            print(" ", l)
        await br.close()

asyncio.run(main())
