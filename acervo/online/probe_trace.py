import asyncio, json, sys
from playwright.async_api import async_playwright

CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = f"https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro={CAR}"

ESPERA = """() => {
  if (!window.__cena) return false;
  let c = 0;
  window.__cena.traverse(n => { if (n.isMesh && /wheel|tyre|tire|pneu|rim/i.test(n.name || '')) c++; });
  return c >= 2;
}"""

JS = """() => {
  const out = { trace: null, wheels: [], grupos: [] };
  try {
    const tr = window.__carroTrace;
    out.trace = tr ? JSON.parse(JSON.stringify(tr)).slice(0, 40) : null;
  } catch (e) { out.trace = 'erro ' + e.message; }
  const cena = window.__cena;
  const V = (window.THREE && window.THREE.Vector3) || null;
  if (cena) cena.traverse(n => {
    const nm = n.name || '';
    if (/wheel|tyre|tire|rim|roda|gab_/i.test(nm) && n.isMesh) {
      let p = null;
      try {
        n.updateWorldMatrix(true, false);
        const m = n.matrixWorld.elements;
        p = [+m[12].toFixed(2), +m[13].toFixed(2), +m[14].toFixed(2)];
      } catch (e) {}
      out.wheels.push({ nome: nm, vis: n.visible, p: p });
    }
    if (/^(roda_|gab_)/.test(nm)) out.grupos.push(nm);
  });
  out.nCena = cena ? cena.children.length : 0;
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1100, "height": 700})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(U, wait_until="load", timeout=120000)
        try:
            await pg.wait_for_function(ESPERA, timeout=240000)
        except Exception as e:
            print("WAIT_FAIL", str(e)[:140])
        await pg.wait_for_timeout(10000)
        r = await pg.evaluate(JS)
        print("ERROS", erros[:3])
        print("TRACE", json.dumps(r["trace"], ensure_ascii=False)[:1400])
        print("GRUPOS", r["grupos"])
        print("WHEELS", json.dumps(r["wheels"], ensure_ascii=False)[:1800])
        print("nCena", r["nCena"])
        await b.close()

asyncio.run(main())
