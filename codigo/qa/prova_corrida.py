#!/usr/bin/env python3
"""Corrida: entra, acelera e recorta a faixa central para inspecionar sobreposição."""
import asyncio, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://bancada.listerfy.com.br/"

async def main():
    erros = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load", timeout=45000)
        await pg.wait_for_timeout(7000)
        await pg.wait_for_selector("#bt-entrar", timeout=30000, state="attached")
        await pg.wait_for_timeout(600)
        await pg.locator("#bt-entrar").click(force=True, timeout=15000)
        await pg.wait_for_timeout(1500)
        await pg.locator("#garagem button").first.click()
        await pg.wait_for_timeout(2500)
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(2500)
        await pg.keyboard.up("Space")
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path="/tmp/corrida.png")
        await pg.screenshot(path="/tmp/faixa.png", clip={"x": 0, "y": 520, "width": 1440, "height": 260})
        d = await pg.evaluate("""() => {
          const t = document.querySelector('#hud').innerText.replace(/\\s+/g,' ');
          const els = [...document.querySelectorAll('#hud *')].filter(e=>e.children.length===0 && /ACELERA|TROCA/.test(e.textContent)).map(e=>{const r=e.getBoundingClientRect();return [e.className, Math.round(r.y), Math.round(r.height), getComputedStyle(e).opacity];});
          return {txt:t.slice(0,200), hint:els};
        }""")
        await b.close()
    print("erros:", erros)
    print(d)

asyncio.run(main())
