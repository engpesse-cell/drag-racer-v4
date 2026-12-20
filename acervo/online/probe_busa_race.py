import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=busa4"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await asyncio.sleep(5)
        await pg.evaluate("() => window.Jogo.carrega()")
        for _ in range(60):
            if await pg.evaluate("() => !!window.__jogo"):
                break
            await asyncio.sleep(1)
        # esconde o hub para a cena 3D aparecer e escolhe a moto
        await pg.evaluate("""() => {
            try { HUB.fecha(); } catch(e) {}
            document.querySelectorAll('.hb-tela.on').forEach(e => e.classList.remove('on'));
            var h = document.getElementById('hub'); if (h) h.classList.remove('on');
            window.__jogo.credito(999999);
            window.__jogo.escolhe('busa');
        }""")
        # espera o verde
        verde = False
        for _ in range(30):
            e = await pg.evaluate("() => window.__jogo.estado()")
            if (e.get("arvore") or {}).get("fase") == "verde":
                verde = True
                break
            await asyncio.sleep(0.7)
        print("verde:", verde)
        async def _foto():
            import asyncio as _a
            await _a.sleep(7.0)
            await pg.screenshot(path="/tmp/busa_meio.png")
        asyncio.ensure_future(_foto())
        await pg.evaluate("() => window.__jogo.gas(1)")

        amostras, marcos = [], {}
        for i in range(60):
            await asyncio.sleep(0.5)
            e = await pg.evaluate("() => window.__jogo.estado()")
            c = e.get("carro") or {}
            s = e.get("som") or {}
            amostras.append({"t": e.get("tempo"), "kmh": round((c.get("v") or 0) * 3.6, 1),
                             "rpm": c.get("rpm"), "mar": c.get("marcha"), "pat": c.get("patinando")})
            for lim in (100, 200):
                k = f"k{lim}"
                if k not in marcos and (c.get("v") or 0) * 3.6 >= lim:
                    marcos[k] = e.get("tempo")
            if "s60" not in marcos and e.get("s60"):
                marcos["s60"] = e.get("s60")
            # troca de marcha na hora: modo carro e' manual, ninguem troca sozinho
            if c.get("rpm") and c.get("rpm") > 9900 and (c.get("marcha") or 1) < 6 and (c.get("emTroca") or 0) <= 0:
                await pg.evaluate(f"() => window.__jogo.marcha({(c.get('marcha') or 1) + 1})")
            if e.get("estado") == "fim":
                marcos["fim"] = e.get("tempo")
                break
        await pg.screenshot(path="/tmp/busa_fim.png")
        print("MARCOS", json.dumps(marcos))
        for a in amostras[:8]:
            print(a)
        e = await pg.evaluate("() => window.__jogo.estado()")
        s = e.get("som") or {}
        print("SOM", json.dumps({k: s.get(k) for k in ("pronto", "rodando", "ctx", "rpm", "blocos", "pela", "nivel", "falha")}))
        print("RESULTADO", json.dumps(e.get("resultado"), ensure_ascii=False)[:300], "FOUL", e.get("foul"))
        await b.close()

asyncio.run(main())
