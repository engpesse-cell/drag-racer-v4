import asyncio, base64, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari"

CAPT = """() => {
  const rd = window.__renderer, sc = window.__cena, cam = window.__camera;
  if (!rd || !sc || !cam) return {erro: 'sem globais', rd: !!rd, sc: !!sc, cam: !!cam};
  rd.render(sc, cam);
  return {png: rd.domElement.toDataURL('image/png'), calls: rd.info.render.calls, tris: rd.info.render.triangles, _v: 1};
}"""

async def shoot(pg, path):
    info = await pg.evaluate(CAPT)
    if info.get("png"):
        open(path, "wb").write(base64.b64decode(info["png"].split(",", 1)[1]))
        return info
    return info

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:180]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:180]))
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
        await pg.evaluate("() => __jogo.escolhe('ferrari')")
        await pg.wait_for_timeout(8000)
        r1 = await shoot(pg, "/root/bancada-online/qa/final_na_linha.png"); print("na linha:", {k: r1[k] for k in ("calls","tris") if k in r1} if "png" in r1 else r1)
        await pg.keyboard.down(" ")
        await pg.wait_for_timeout(9000)
        est = await pg.evaluate("() => __jogo.estado()")
        r2 = await shoot(pg, "/root/bancada-online/qa/final_rolando.png"); print("rolando:", {k: r2[k] for k in ("calls","tris") if k in r2} if "png" in r2 else r2)
        await pg.keyboard.up(" ")
        print("estado:", json.dumps({k: est.get(k) for k in ("estado", "fps", "dist", "tempo", "camera", "foul")}, ensure_ascii=False))
        print("carro:", json.dumps(est.get("carro"), ensure_ascii=False))
        print("pecas:", json.dumps(await pg.evaluate("() => window.Cenario.pecas()"), ensure_ascii=False))
        print("render:", json.dumps(await pg.evaluate("() => { const r=window.__renderer; return {tm:r.toneMapping, exp:+r.toneMappingExposure.toFixed(3), sombra:r.shadowMap.enabled}; }")))
        print("erros:", [l for l in logs if l.startswith("ERR")][:4])
        await b.close()

asyncio.run(main())
