import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"
JS = """() => { const out = []; window.__cena.traverse(o => { if (!o.isMesh || !o.geometry) return;
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
  const dx = bb.max.x - bb.min.x; if (dx < 900) return;
  const m = o.material || {};
  out.push({ dx: +dx.toFixed(0), dz: +(bb.max.z-bb.min.z).toFixed(1), y: +o.position.y.toFixed(3),
    vis: o.visible, cor: m.color ? '#'+m.color.getHexString() : '?',
    map: m.map ? (m.map.image ? m.map.image.width+'x'+m.map.image.height : 'img?') : 'sem-map',
    rep: m.map && m.map.repeat ? [+m.map.repeat.x.toFixed(1), +m.map.repeat.y.toFixed(1)] : null }); });
  return { n: out.length, lista: out }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader"])
        pg = await b.new_page(viewport={"width":1100,"height":620})
        pg.on("pageerror", lambda e: print("PAGEERROR", e))
        await pg.goto(U, wait_until="load")
        await pg.wait_for_timeout(30000)
        print("JOG", json.dumps(await pg.evaluate(JS)))
        await b.close()
asyncio.run(main())
