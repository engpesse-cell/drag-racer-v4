import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?carro=busa&pista=litoral&auto=1"

async def main():
    logs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        pg.on("console", lambda m: logs.append(m.text[:200]))
        pg.on("pageerror", lambda e: logs.append("ERR " + str(e)[:200]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await pg.wait_for_timeout(10000)
        info = await pg.evaluate("""() => {
          const o = {};
          o.temCenario = !!window.Cenario;
          try { o.pecas = window.Cenario ? Cenario.pecas() : null; } catch(e){ o.pecas = 'erro:'+e.message; }
          o.temPistaFn = !!(window.Cenario && Cenario.pista);
          o.jogo = !!window.__jogo;
          o.escolhe = !!(window.__jogo && window.__jogo.escolhe);
          o.estado = window.__jogo ? window.__jogo.estado().estado : null;
          o.hub = (document.getElementById('hub')||{}).style ? document.getElementById('hub').style.display : 'sem hub';
          return o;
        }""")
        print("INFO", json.dumps(info))
        # tenta aplicar na mão
        r = await pg.evaluate("""() => {
          const out = {};
          try { out.pista = Cenario.pista('litoral'); } catch(e){ out.pistaErr = e.message; }
          try { window.__jogo.escolhe('busa'); out.escolheu = true; } catch(e){ out.escolheErr = e.message; }
          return out;
        }""")
        await pg.wait_for_timeout(6000)
        print("MANUAL", json.dumps(r))
        st = await pg.evaluate("() => window.__jogo ? window.__jogo.estado() : null")
        print("ESTADO2", json.dumps(st and {"estado": st.get("estado"), "carro": (st.get("carro") or {}).get("id"), "som": st.get("som", {}).get("pronto")}))
        await pg.screenshot(path="/tmp/auto1.png", timeout=90000)
        for l in logs:
            if any(k in l for k in ["cenario", "jogo", "ERR", "fluxo"]):
                print(" ", l)
        await b.close()

asyncio.run(main())
