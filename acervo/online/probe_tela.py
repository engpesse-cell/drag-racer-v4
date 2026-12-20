import asyncio, os, sys
from playwright.async_api import async_playwright
OUT = "/root/bancada-online/qa"
U = "https://bancada.listerfy.com.br/antigo.html?pista=rota66&auto=1&carro="
IDS = sys.argv[1:] or ["ferrari"]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 960, "height": 560})
        for i in IDS:
            await pg.goto(U + i, wait_until="domcontentloaded", timeout=90000)
            await pg.wait_for_function("window.__rodasModulares && window.__rodasModulares.montadas > 0", timeout=240000)
            await pg.wait_for_timeout(22000)
            d = await pg.evaluate("""() => {
                const T = window.THREE, s = window.__cena;
                const rodas = [];
                s.traverse(n => {
                  if (!n.isMesh || !n.parent || !n.parent.name || n.parent.name.indexOf('roda_') !== 0) return;
                  const b = new T.Box3().setFromObject(n.parent);
                  rodas.push({nome: n.parent.name, minY: +b.min.y.toFixed(3),
                              cx: +n.parent.getWorldPosition(new T.Vector3()).x.toFixed(2),
                              cz: +n.parent.getWorldPosition(new T.Vector3()).z.toFixed(2),
                              peca: n.name});
                });
                return {r: window.__rodasModulares, rodas: rodas,
                        hud: (document.querySelector('#hud')||{}).innerText || ''};}""")
            print(i, json.dumps(d, ensure_ascii=False)[:1400], flush=True)
            await pg.screenshot(path=f"{OUT}/tela_{i}.png", timeout=180000)
            print("print:", f"{OUT}/tela_{i}.png", flush=True)
        await b.close()

import json
asyncio.run(main())
