import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        logs = []
        pg.on("console", lambda m: logs.append(m.text))
        await pg.goto(U, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_function("window.__rodasModulares && window.__rodasModulares.montadas > 0", timeout=240000)
        await pg.wait_for_timeout(20000)
        d = await pg.evaluate("""() => {
            const out = {rodas: []};
            window.__cena.traverse(n => {
              if (!n.name || n.name.indexOf('roda_') !== 0) return;
              const pecas = [];
              n.traverse(x => { if (x.isMesh) pecas.push({n: x.name, mat: (x.material||{}).color ? '#' + x.material.color.getHexString() : '?'}); });
              out.rodas.push({roda: n.name, pecas: pecas});
            });
            try { out.save = JSON.parse(localStorage.getItem('save') || '{}'); } catch (e) { out.save = 'erro'; }
            return out;}""")
        print("RODAS_CHILDREN", json.dumps(d["rodas"], ensure_ascii=False)[:900], flush=True)
        print("SAVE", json.dumps({k: v for k, v in (d.get("save") or {}).items() if k in ("pecas", "carro", "rodas", "aro")}, ensure_ascii=False)[:700], flush=True)
        print("LOG", json.dumps([l for l in logs if "RODA" in l or "falhou" in l][:10], ensure_ascii=False), flush=True)
        await b.close()

asyncio.run(main())
