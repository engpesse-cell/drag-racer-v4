#!/usr/bin/env python3
"""PROVA DO HUB NO PADRÃO DE JOGO — antes (já em 02-menu.png) e depois (skin aplicada).

Abre o build no ar, entra no hub, injeta `arte/ux/hub-skin.js` e tira o print pela CDP
(o `page.screenshot` estoura quando o laço 3D está rodando).
"""
import base64
import os
import time

from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
AQUI = os.path.dirname(os.path.abspath(__file__))
SKIN = os.path.join(os.path.dirname(os.path.dirname(AQUI)), "arte", "ux", "hub-skin.js")
OUT = os.path.join(AQUI, "shots", "desktop")
ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--mute-audio"]


def espera(pg, js, t=120, d=""):
    t0 = time.time()
    while time.time() - t0 < t:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.2)
    raise RuntimeError("timeout " + (d or js[:40]))


def tirar(pg, nome):
    cdp = pg.context.new_cdp_session(pg)
    r = cdp.send("Page.captureScreenshot", {"format": "png"})
    p = os.path.join(OUT, nome)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("   %s (%d B)" % (nome, os.path.getsize(p)), flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg.goto(URL, wait_until="load", timeout=120000)
    espera(pg, "() => !!window.HUB", 120, "hub")
    time.sleep(1.2)
    pg.evaluate("() => { const b = document.querySelector('#hub .hb-tela.on .hb-bt'); if (b) b.click(); }")
    time.sleep(1.4)
    print("tela:", pg.evaluate("() => window.HUB.atual()"), flush=True)

    # medida do que existe hoje, para o relatório
    hoje = pg.evaluate("""() => {
      const g = document.querySelector('#hub .hb-tela.on .hb-grade');
      const bs = Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'));
      const q = g ? g.getBoundingClientRect() : null;
      return {cards: bs.length,
              grade: q ? [Math.round(q.width), Math.round(q.height)] : null,
              alturas: bs.map(e => Math.round(e.getBoundingClientRect().height)),
              titulos: bs.map(e => (e.querySelector('b') || {}).textContent),
              repetidos: bs.length - new Set(bs.map(e => (e.querySelector('b')||{}).textContent)).size};
    }""")
    print("ANTES:", hoje, flush=True)

    with open(SKIN) as f:
        pg.evaluate(f.read())
    time.sleep(1.0)
    depois = pg.evaluate("""() => {
      const bs = Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'));
      const q = bs[0] ? bs[0].getBoundingClientRect() : null;
      return {linhas: bs.map(e => ({ir: e.getAttribute('data-ir'),
                                    h: Math.round(e.getBoundingClientRect().height),
                                    w: Math.round(e.getBoundingClientRect().width)})),
              primeiro: q ? Math.round(q.width) : null};
    }""")
    print("DEPOIS:", depois, flush=True)
    tirar(pg, "12-hub-proposta.png")

    # teclado: seta para, Enter entra, Esc volta — só teclado
    pg.evaluate("() => document.body.focus()")
    seq = []
    for i in range(6):
        pg.keyboard.press("ArrowDown")
        time.sleep(0.25)
        seq.append(pg.evaluate("() => document.activeElement ? (document.activeElement.textContent||'').replace(/\\s+/g,' ').trim().slice(0,24) : null"))
    print("FOCO COM SETAS:", seq, flush=True)
    pg.keyboard.press("Enter")
    time.sleep(1.2)
    print("ENTER LEVOU A:", pg.evaluate("() => window.HUB.atual()"), flush=True)
    pg.keyboard.press("Escape")
    time.sleep(1.0)
    print("ESC VOLTOU A:", pg.evaluate("() => window.HUB.atual()"), flush=True)
    b.close()
