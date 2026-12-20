import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?probe=glb3"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1100, "height": 620})
        await pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        await asyncio.sleep(4)
        await pg.evaluate("() => window.Jogo.carrega()")
        for _ in range(60):
            if await pg.evaluate("() => !!window.__jogo"):
                break
            await asyncio.sleep(1)
        await pg.evaluate("""() => {
            try { HUB.fecha(); } catch(e) {}
            document.querySelectorAll('.hb-tela.on').forEach(e => e.classList.remove('on'));
            var h = document.getElementById('hub'); if (h) h.classList.remove('on');
            window.__jogo.credito(999999);
            window.__jogo.camera('lado');
        }""")
        await pg.evaluate("() => window.__jogo.escolhe('busa')")
        await asyncio.sleep(20)
        # mede o grupo do carro do jogador: escala, bbox, posicao
        m = await pg.evaluate("""() => {
            var out = {};
            try {
              var cena = window.__jogo.cena();
              var T = window.THREE;
              var alvo = null;
              cena.traverse(function(n){
                if (n.userData && n.userData.carroJogador) alvo = n;
              });
              out.temCena = !!cena;
              out.filhosCena = cena.children.length;
              out.nomes = cena.children.map(function(c){ return (c.name||c.type)+':'+(c.userData&&c.userData.carro?'CARRO':'') ; }).slice(0,25);
            } catch(e) { out.erro = String(e); }
            return out;
        }""")
        print("CENA", json.dumps(m, ensure_ascii=False)[:800])
        try:
            await pg.screenshot(path="/tmp/glb_ok.png", timeout=90000)
            print("FOTO ok")
        except Exception as e:
            print("FOTO falhou", str(e)[:100])
        await b.close()

asyncio.run(main())
