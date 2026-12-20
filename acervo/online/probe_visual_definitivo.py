import asyncio, json
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&carro=ferrari"

MEDE = """() => {
  const out = {};
  const rd = window.__renderer;
  out.three = !!(window.THREE);
  out.cenario = !!(window.Cenario);
  out.hdrenv = !!(window.HDRENV);
  try { out.pecas = window.Cenario ? window.Cenario.pecas() : null; } catch(e) { out.pecas = 'ERRO '+e.message; }
  if (rd) {
    out.toneMapping = rd.toneMapping;            // 4 = ACESFilmic
    out.exposure = rd.toneMappingExposure;
    out.shadowMap = rd.shadowMap.enabled;
    out.shadowType = rd.shadowMap.type;
    out.pixelRatio = rd.getPixelRatio();
    out.drawCalls = rd.info.render.calls;
    out.triangulos = rd.info.render.triangles;
  }
  if (window.QUAL) out.qual = JSON.stringify(window.QUAL);
  const sc = window.__scene || (window.Pista && window.Pista.scene) || null;
  if (sc) {
    out.cenas = sc.children.length;
    let sombra = 0, recebe = 0, luzes = 0;
    sc.traverse(n => { if (n.isMesh) { if (n.castShadow) sombra++; if (n.receiveShadow) recebe++; } if (n.isLight) luzes++; });
    out.malhasProjetandoSombra = sombra;
    out.malhasRecebendo = recebe;
    out.luzes = luzes;
    out.ambiente = !!sc.environment;
    // poeira: malhas com nome de poeira
    let poeira = 0; sc.traverse(n => { if (/poeira/i.test(n.name||'')) poeira++; });
    out.malhasPoeira = poeira;
  }
  out.grupoCarro = !!(window.Pista && window.Pista.grupo);
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        cons, erros = [], []
        pg.on("console", lambda m: cons.append((m.type, m.text[:200])))
        pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
        await pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        await asyncio.sleep(5)
        try:
            await pg.evaluate("() => window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
        except Exception as e:
            print("carrega erro", e)
        for i in range(60):
            if await pg.evaluate("() => !!(window.__renderer && window.Cenario && window.__jogo)"):
                break
            await asyncio.sleep(1)
        await asyncio.sleep(10)
        print("RENDER:", await pg.evaluate("() => !!window.__renderer"), flush=True)
        print(json.dumps(await pg.evaluate(MEDE), ensure_ascii=False, indent=1), flush=True)
        await pg.screenshot(path="/root/bancada-online/qa/definitivo_cenario.png")
        print("ERROS:", erros[:5])
        print("AVISOS:", [c for c in cons if 'cenario' in c[1] or 'hdr' in c[1].lower()][:6])
        await b.close()

asyncio.run(main())
