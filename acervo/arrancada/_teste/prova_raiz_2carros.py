import asyncio, json
from playwright.async_api import async_playwright

ROOT = "https://bancada.listerfy.com.br/"
OUT = "/root/arrancada/_teste/shots/raiz"

JS_START = """(id) => { document.querySelector('#bt-entrar').click(); window.__jogo.escolhe(id); return window.__jogo.estado().estado; }"""

async def corre( pg, cid, tag):
    st = await pg.evaluate(JS_START, cid)
    print(f"[{cid}] escolhe -> {st}")
    for i in range(12):
        await pg.wait_for_timeout(600)
        s = await pg.evaluate("window.__jogo.estado()")
        c = s.get('carro') or {}
        print(f"  t{i:02d} {s['estado']:8s} cam={s['camera']:10s} x={c.get('x')} v={c.get('v')} fps={s['fps']}")
        if i in (0, 2, 4, 7, 11):
            await pg.screenshot(path=f"{OUT}_{tag}_{i:02d}.png", timeout=150000)
    await pg.evaluate("window.__jogo.gas(true)")
    for i in range(6):
        await pg.wait_for_timeout(700)
        s = await pg.evaluate("window.__jogo.estado()")
        c = s.get('carro') or {}
        print(f"  gas{i} cam={s['camera']:10s} x={c.get('x')} v={c.get('v')} m={c.get('marcha')} fps={s['fps']}")
        if i in (1, 4):
            await pg.screenshot(path=f"{OUT}_{tag}_gas{i}.png", timeout=150000)
    await pg.evaluate("window.__jogo.gas(false)")
    await pg.reload(wait_until="commit", timeout=60000)
    await pg.wait_for_function("window.__jogo !== undefined", timeout=180000)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox", "--mute-audio"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        errs = []
        pg.on("pageerror", lambda e: errs.append("ERR " + str(e)[:160]))
        pg.on("console", lambda m: errs.append("C " + m.text[:140]) if m.type == "error" else None)
        await pg.goto(ROOT, wait_until="commit", timeout=60000)
        await pg.wait_for_function("window.__jogo !== undefined", timeout=180000)
        await pg.wait_for_timeout(2000)
        await corre(pg, "ferrari", "ferrari")
        await corre(pg, "corvette", "corvette")
        print("ERROS:", json.dumps(errs[:10], ensure_ascii=False))
        await b.close()

asyncio.run(main())
