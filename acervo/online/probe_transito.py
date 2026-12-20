import asyncio, base64, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        cons, erros, nets = [], [], []
        pg.on("console", lambda m: cons.append(m.text[:220]))
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        pg.on("response", lambda r: nets.append((r.status, r.url.split("/")[-1][:45])) if r.url.endswith(".glb") or "cenario" in r.url else None)
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await asyncio.sleep(5)
        try:
            await pg.evaluate("() => window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
        except Exception:
            pass
        for i in range(60):
            if await pg.evaluate("() => !!(window.__renderer && window.Cenario)"):
                break
            await asyncio.sleep(1)
        # espera o transito aparecer (ate 60 s)
        visto = 0
        for i in range(30):
            d = await pg.evaluate("() => window.Cenario.pecas()")
            visto = max(visto, d.get("transito", 0))
            if d.get("transito", 0) > 0:
                break
            await asyncio.sleep(2)
        print("pecas final:", json.dumps(await pg.evaluate("() => window.Cenario.pecas()"), ensure_ascii=False))
        print("transito max visto:", visto)
        print("redes glb/cenario:", nets[-8:])
        print("console cenario:", [c for c in cons if "cenario" in c][:10])
        print("erros:", erros[:4])
        # print do proprio canvas (page.screenshot trava em fonte no headless)
        try:
            info = await pg.evaluate("""() => {
              const rd = window.__renderer, sc = window.__scene;
              let out = {rend: !!rd};
              if (rd) { rd.render(window.__scene, window.__camera); out.png = rd.domElement.toDataURL('image/png'); }
              return out;
            }""")
            if info.get("png"):
                raw = info["png"].split(",", 1)[1]
                open("/root/bancada-online/qa/definitivo_cenario.png", "wb").write(base64.b64decode(raw))
                print("print salvo")
        except Exception as e:
            print("print falhou:", str(e)[:120])
        await b.close()

asyncio.run(main())
