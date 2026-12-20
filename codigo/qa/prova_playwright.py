#!/usr/bin/env python3
"""Prova visual/sintaxe da ARRANCADA com Playwright. Uso: prova.py URL [--shot arquivo.png]"""
import sys, json, asyncio
from playwright.async_api import async_playwright

URL = sys.argv[1]
SHOT = sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == "--shot" else "/tmp/arrancada.png"

async def main():
    erros, logs = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                         "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        pg.on("pageerror", lambda e: erros.append("pageerror: " + str(e)))
        pg.on("console", lambda m: logs.append(m.type + ": " + m.text) if m.type in ("error", "warning") else None)
        await pg.goto(URL, wait_until="load", timeout=45000)
        await pg.wait_for_timeout(7000)
        d = await pg.evaluate("""() => {
          const q = s => document.querySelector(s);
          const hud = q('#hud'), gar = q('#garagem');
          const rad = {}, fs = {};
          document.querySelectorAll('*').forEach(el => {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            const r = cs.borderTopLeftRadius; const f = cs.fontSize;
            const rw = el.getBoundingClientRect().width;
            if (rw > 0) { rad[r] = (rad[r]||0)+1; fs[f] = (fs[f]||0)+1; }
          });
          const cv = q('#pista3d');
          return {
            title: document.title,
            boot: q('#carregando') ? getComputedStyle(q('#carregando')).opacity + '|' + q('#carregando').className : 'removido',
            canvas: cv ? [cv.width, cv.height, cv.getBoundingClientRect().width] : null,
            webgl: !!(cv && (cv.getContext('webgl2') || cv.getContext('webgl'))),
            hudHTML: hud ? hud.innerHTML.length : -1,
            hudNodes: hud ? hud.querySelectorAll('*').length : -1,
            hudText: hud ? hud.innerText.replace(/\\s+/g,' ').slice(0,220) : '',
            garNodes: gar ? gar.querySelectorAll('*').length : -1,
            botoes: document.querySelectorAll('button, .bt, [role=button]').length,
            garText: gar ? gar.innerText.replace(/\\s+/g,' ').slice(0,220) : '',
            radiiVisiveis: Object.keys(rad).sort(),
            fontesVisiveis: Object.keys(fs).sort(),
            bodyBg: getComputedStyle(document.body).backgroundColor
          };
        }""")
        await pg.screenshot(path=SHOT, full_page=False)
        await b.close()
    print(json.dumps({"url": URL, "erros": erros, "console": logs[:12], "dom": d}, ensure_ascii=False, indent=1))

asyncio.run(main())
