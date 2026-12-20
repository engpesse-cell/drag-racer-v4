import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=busa2"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        nets, erros = [], []
        pg.on("response", lambda r: nets.append((r.status, r.url.split("/")[-1])) if ("hayabusa" in r.url) else None)
        pg.on("pageerror", lambda e: erros.append(str(e)[:150]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await asyncio.sleep(6)
        # entra pelo botao do login (e' ele que dispara o boot do jogo)
        await pg.evaluate("() => { try { window.Jogo.carrega(); } catch(e) { console.log('CARREGA_ERRO '+e.message); } }")
        cons = []
        pg.on("console", lambda m: cons.append((m.type, m.text[:200])))
        for i in range(45):
            if await pg.evaluate("() => !!window.__jogo"):
                break
            await asyncio.sleep(1)
        print("direto api:", await pg.evaluate("() => !!window.__jogo"))
        r = await pg.evaluate("""() => {
            var J = window.__jogo, out = {};
            try { J.credito(999999); out.cr = 1; } catch(e) { out.credito = String(e); }
            try { out.compra = J.compra('busa'); } catch(e) { out.compra = String(e); }
            try { out.card = J.catalogo().filter(c => c.id === 'busa'); } catch(e) { out.cat = String(e); }
            try { J.escolhe('busa'); out.escolheu = true; } catch(e) { out.escolheu = String(e); }
            return out;
        }""")
        print("PRE", json.dumps(r, ensure_ascii=False)[:700])
        await pg.evaluate("() => { try { window.__jogo.gas(1); } catch(e){} }")
        for i in range(8):
            await asyncio.sleep(3)
            e = await pg.evaluate("() => window.__jogo.estado()")
            c = e.get("carro") or {}
            som = e.get("som")
            print(f"t{(i+1)*3:>2}s", json.dumps({"est": e.get("estado"),
                  "kmh": round((c.get("v") or 0) * 3.6, 1), "rpm": c.get("rpm"), "mar": c.get("marcha"),
                  "pat": c.get("patinando"), "temp": c.get("temp"),
                  "som": (som.get("estado") if isinstance(som, dict) else som),
                  "cam": e.get("camera")}, ensure_ascii=False))
        await pg.screenshot(path="/tmp/busa_carro.png")
        print("REDE", nets[:5])
        print("CONSOLE", [c for c in cons if c[0] in ('error',) or 'CARREGA' in c[1]][:6])
        print("ERROS", erros[:4])
        await b.close()

asyncio.run(main())
