#!/usr/bin/env python3
"""Dump da GARAGEM na RAIZ (o que o regente mede): 1 card por linha, com o que a
tela mostra — selo de cilindros, ficha, rodapé, estado. Sem interpretação.

Uso: python3 dump_garagem_raiz.py [url] [1440x900]
"""
import sys
import time

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://bancada.listerfy.com.br/"
VP = sys.argv[2] if len(sys.argv) > 2 else "1440x900"
W, H = (int(x) for x in VP.split("x"))

JS = """() => {
  const cards = [].slice.call(document.querySelectorAll('#garagem .gar-card'));
  return cards.map(function (b) {
    const ft = [].slice.call(b.querySelectorAll('.gc-ft'));
    const num = [].slice.call(b.querySelectorAll('.gc-num div')).map(function (d) {
      return d.textContent.replace(/\\s+/g, '');
    });
    return {
      nome: ((b.querySelector('.gc-nome') || {}).textContent || '').trim(),
      selo: ((b.querySelector('.gc-badge') || {}).textContent || '').trim(),
      num: num.join(' '),
      fts: ft.map(function (f) { return f.textContent.trim(); }).join(' || '),
      aria: b.getAttribute('aria-disabled'),
      opac: +getComputedStyle(b).opacity,
      w: Math.round(b.getBoundingClientRect().width)
    };
  });
}"""

with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                   "--enable-unsafe-swiftshader", "--mute-audio"])
    ctx = nav.new_context(viewport={"width": W, "height": H})
    pg = ctx.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(URL, wait_until="load", timeout=120000)
    for _ in range(120):
        if pg.evaluate("() => document.querySelectorAll('#garagem .gar-card').length > 0"):
            break
        time.sleep(0.5)
    time.sleep(0.6)
    # o boot abre o MENU por cima da garagem: fecha para a captura mostrar a garagem
    pg.evaluate("() => { if (window.HUD && window.HUD.menu) window.HUD.menu.fecha(); }")
    time.sleep(0.45)
    cards = pg.evaluate(JS)
    print("URL %s · %dx%d · %d cards" % (URL, W, H, len(cards)))
    for i, c in enumerate(cards, 1):
        print("%2d %-28s [%-6s] %-34s | %-52s | aria=%s op=%.2f" % (
            i, c["nome"][:28], c["selo"], c["num"][:34], c["fts"][:52], c["aria"], c["opac"]))
    print("pageerror/console error: %s" % (erros[:4] or 0))
    if len(sys.argv) > 3:
        pg.screenshot(path=sys.argv[3], timeout=180000)
        print("captura:", sys.argv[3])
    nav.close()
