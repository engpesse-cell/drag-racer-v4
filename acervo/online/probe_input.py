import asyncio, json, sys
from playwright.async_api import async_playwright
CAR = sys.argv[1] if len(sys.argv) > 1 else "busa"
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro=" + CAR
E = """() => !!(window.__pivosPorCarro && Object.keys(window.__pivosPorCarro).length>=2)"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader","--no-sandbox"])
        pg = await b.new_page(viewport={"width":1100,"height":700})
        erros=[]; pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(U, wait_until="load", timeout=120000)
        try: await pg.wait_for_function(E, timeout=300000)
        except Exception: print("WAIT_FAIL")
        await pg.wait_for_timeout(3000)
        d = await pg.evaluate("""() => {
          const k = Object.keys(window.__pivosObjPorCarro||{});
          const bike = k.filter(x=>x.indexOf('hayabusa')>=0)[0];
          window.__q0 = bike ? window.__pivosObjPorCarro[bike].map(n=>n.quaternion.toArray()) : null;
          window.__bike = bike || null;
          window.dispatchEvent(new KeyboardEvent('keydown', {key:' ', code:'Space', bubbles:true}));
          return {bike: bike, q0: window.__q0};
        }""")
        await pg.wait_for_timeout(75000)
        r = await pg.evaluate("""() => {
          const bike = window.__bike;
          const q1 = bike ? window.__pivosObjPorCarro[bike].map(n=>n.quaternion.toArray().map(v=>+v.toFixed(3))) : null;
          const hud = ((document.querySelector('#hud')||{}).textContent||'');
          return {q1: q1, hud: hud, gate: (window.__gate||null), est: (window.__esperaProntidao||null)};
        }""")
        print("ERROS", erros[:2])
        print("BIKE", d["bike"])
        print("Q0", json.dumps(d["q0"]))
        print("Q1", json.dumps(r["q1"]))
        print("GATE", json.dumps(r["gate"]))
        print("HUD", r["hud"][:120])
        await b.close()
asyncio.run(main())
