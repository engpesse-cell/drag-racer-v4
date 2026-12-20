import asyncio, json
from playwright.async_api import async_playwright
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=ferrari"

JS = """() => {
  const por = window.__rodasPorCarro || {};
  const out = {};
  for (const k in por) {
    const v = por[k];
    out[k] = { montadas: v.montadas, medida: v.medida, raio: v.raio, modo: v.modo, escondidas: v.escondidasDeFabrica };
  }
  // conta pecas por roda do ultimo carro montado
  let pecas = null;
  if (window.__cena) {
    const c = {};
    window.__cena.traverse(n => {
      if (!n.name || !/^roda_(di|de|ti|te)$/.test(n.name)) return;
      let q = 0, nomes = [];
      n.traverse(x => { if (x.isMesh) { q++; nomes.push(x.name || '?'); } });
      c[n.name] = { meshes: q, nomes: nomes.slice(0, 9) };
    });
    pecas = c;
  }
  return { por, pecas, hud: (document.querySelector('#hud') || {}).textContent };
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1100, "height": 700})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(U, wait_until="load", timeout=120000)
        try:
            await pg.wait_for_function("() => window.__rodasPorCarro && Object.keys(window.__rodasPorCarro).length >= 2", timeout=180000)
        except Exception as e:
            print("WAIT_FAIL", e)
        await pg.wait_for_timeout(3000)
        r = await pg.evaluate(JS)
        print("ERROS", erros[:3])
        print("POR_CARRO", json.dumps(r["por"], ensure_ascii=False))
        print("PECAS_POR_RODA", json.dumps(r["pecas"], ensure_ascii=False))
        await b.close()

asyncio.run(main())
