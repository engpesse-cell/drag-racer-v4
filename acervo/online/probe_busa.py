import asyncio, json, sys
from playwright.async_api import async_playwright

CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = f"https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro={CAR}"

ESPERA = """() => {
  const h = (document.querySelector('#hud') || {}).textContent || '';
  return !window.__corpoPedido && h.toLowerCase().indexOf('carregando') < 0 &&
         window.__cena && window.__cena.children.length > 6;
}"""

JS = """() => {
  const rodaGrupos = [], malhas = [], piv = [];
  const cena = window.__cena;
  if (cena) cena.traverse(n => {
    const nm = n.name || '';
    if (/^(roda_|gab_)/.test(nm)) rodaGrupos.push(nm);
    if (n.isMesh && /wheel|tyre|tire|pneu|rim/i.test(nm)) {
      malhas.push({ nome: nm, vis: n.visible, pvis: !!(n.parent && n.parent.visible) });
    }
  });
  (window.__pivosObj || []).forEach(p => {
    const w = p.getWorldPosition ? p.getWorldPosition(new p.position.constructor()) : null;
    piv.push({ nome: p.name, pos: w ? [+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3)] : null });
  });
  return {
    geoRoda: window.__geoRoda || null,
    gabarito: window.__rodasGabarito || null,
    porCarro: window.__rodasPorCarro || null,
    rodasPivo: window.__rodasPivo || null,
    gruposRoda: rodaGrupos,
    malhasRoda: malhas.slice(0, 14),
    pivos: piv,
    hud: (document.querySelector('#hud') || {}).textContent
  };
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
        await pg.wait_for_timeout(8000)
        r = await pg.evaluate(JS)
        print("ERROS", erros[:3])
        print(json.dumps(r, ensure_ascii=False, indent=1)[:3200])
        await pg.screenshot(path="/root/bancada-online/qa/busa_tela.png", timeout=180000)
        print("print: /root/bancada-online/qa/busa_tela.png")
        await b.close()

asyncio.run(main())
