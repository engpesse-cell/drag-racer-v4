import asyncio, base64, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari&auto=1"

CAPT = """() => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais'};
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'), calls: rd.info.render.calls, tris: rd.info.render.triangles};
}"""

async def shoot(pg, path):
    info = await pg.evaluate(CAPT)
    if info.get("png"):
        open(path, "wb").write(base64.b64decode(info["png"].split(",", 1)[1]))
        return {k: info[k] for k in ("calls", "tris")}
    return info

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:160]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:160]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(3000)
        try:
            await pg.evaluate("() => window.Jogo && Jogo.carrega()")
        except Exception as e:
            logs.append("carrega " + str(e)[:120])
        for i in range(60):
            if await pg.evaluate("() => !!(window.__renderer && window.Cenario && window.__jogo)"):
                break
            await pg.wait_for_timeout(1000)
        for i in range(40):
            if (await pg.evaluate("() => window.Cenario.pecas()")).get("transito", 0) > 0:
                break
            await pg.wait_for_timeout(1500)
        print("planos:", await pg.evaluate("() => window.Cameras ? Object.keys(window.Cameras.PLANOS) : null"))
        await pg.keyboard.down(" ")
        for i in range(14):
            await pg.wait_for_timeout(2000)
            est = await pg.evaluate("() => __jogo.estado()")
            if est.get("tempo", 0) > 1.2:
                break
        r = await shoot(pg, "/root/bancada-online/qa/final_rolando.png")
        est = await pg.evaluate("() => __jogo.estado()")
        await pg.keyboard.up(" ")
        print("rolando:", r)
        print("estado:", json.dumps({k: est.get(k) for k in ("estado", "fps", "dist", "tempo", "camera", "foul")}, ensure_ascii=False))
        print("carro:", json.dumps(est.get("carro"), ensure_ascii=False))
        print("qualidade:", json.dumps(await pg.evaluate("() => window.__qualidade || null")))
        print("erros:", [l for l in logs if l.startswith("ERR")][:4])
        await b.close()

asyncio.run(main())
