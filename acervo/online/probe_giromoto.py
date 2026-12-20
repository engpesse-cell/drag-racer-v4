import asyncio, json, sys
from playwright.async_api import async_playwright

CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = f"https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro={CAR}"

ESPERA = """() => {
  const m = window.__pivosObjPorCarro || {};
  const k = Object.keys(m).find(x => x.indexOf('hayabusa') >= 0 || x.indexOf('ferrari') >= 0);
  return !!k && m[k].length > 0;
}"""

ANTES = """() => {
  const out = {};
  const m = window.__pivosObjPorCarro || {};
  Object.keys(m).forEach(u => out[u] = m[u].map(n => n.quaternion.toArray().map(v => +v.toFixed(3))));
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
            print("WAIT_FAIL", str(e)[:120])
        await pg.wait_for_timeout(4000)
        try:
            await pg.click("canvas", timeout=8000)
        except Exception as e:
            print("CLICK_FAIL", str(e)[:80])
        antes = await pg.evaluate(ANTES)
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(4500)
        depois = await pg.evaluate(ANTES)
        await pg.keyboard.up("Space")
        vel = await pg.evaluate("""() => {
          const h = (document.querySelector('#hud') || {}).textContent || '';
          return h.slice(0, 120);
        }""")
        print("ERROS", erros[:3])
        print("ANTES", json.dumps(antes, ensure_ascii=False))
        print("DEPOIS", json.dumps(depois, ensure_ascii=False))
        print("HUD", vel)
        await pg.screenshot(path=f"/root/bancada-online/qa/{CAR}_andando.png", timeout=180000)
        print("print ok")
        await b.close()

asyncio.run(main())
