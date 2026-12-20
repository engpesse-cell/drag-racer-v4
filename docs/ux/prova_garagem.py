#!/usr/bin/env python3
"""PROVA DA GARAGEM NO PADRÃO DE JOGO — mede ordem/legibilidade antes e depois da skin."""
import base64
import os
import time

from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
AQUI = os.path.dirname(os.path.abspath(__file__))
SKIN = os.path.join(os.path.dirname(os.path.dirname(AQUI)), "arte", "ux", "garagem-skin.js")
OUT = os.path.join(AQUI, "shots", "desktop")
ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--mute-audio"]


def espera(pg, js, t=180, d=""):
    t0 = time.time()
    while time.time() - t0 < t:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.25)
    raise RuntimeError("timeout " + (d or js[:40]))


def tirar(pg, nome):
    cdp = pg.context.new_cdp_session(pg)
    r = cdp.send("Page.captureScreenshot", {"format": "png"})
    p = os.path.join(OUT, nome)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("   %s (%d B)" % (nome, os.path.getsize(p)), flush=True)


MEDE = """() => {
  const cards = Array.from(document.querySelectorAll('#garagem .gar-card'));
  const sub = document.querySelector('#garagem .gar-sub');
  const painel = document.querySelector('#garagem .gar-bt-3d');
  const q = (e) => e ? e.getBoundingClientRect() : null;
  const ft = cards.map(c => { const f = c.querySelectorAll('.gc-ft'); return f.length ? getComputedStyle(f[f.length-1]).color : null; });
  return {
    total: cards.length,
    ordem: cards.slice(0, 8).map(c => (c.querySelector('.gc-nome')||{}).textContent),
    jogaveis_no_topo: cards.slice(0, 8).filter(c => c.getAttribute('aria-disabled') !== 'true').length,
    sub: q(sub) ? {w: Math.round(q(sub).width), h: Math.round(q(sub).height), txt: (sub.textContent||'').trim().slice(0,80)} : null,
    painel_x: q(painel) ? Math.round(q(painel).x) : null,
    sub_fim_x: q(sub) ? Math.round(q(sub).x + q(sub).width) : null,
    cor_sem_carro: ft[ft.length-1],
    tem_divisoria: !!document.querySelector('#garagem .gar-divisoria'),
    foco: (function(){ const a = document.activeElement; return a ? (a.textContent||'').replace(/\\s+/g,' ').trim().slice(0,30) : null; })()
  };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg.goto(URL, wait_until="load", timeout=120000)
    espera(pg, "() => !!window.HUB", 120, "hub")
    time.sleep(1.0)
    pg.evaluate("() => { const b = document.querySelector('#hub .hb-tela.on .hb-bt'); if (b) b.click(); }")
    time.sleep(1.0)
    pg.evaluate("() => window.Jogo && window.Jogo.carrega && window.Jogo.carrega()")
    espera(pg, "() => !!window.__jogo", 260, "3D")
    idx = pg.evaluate("""() => Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'))
        .findIndex(e => (e.textContent||'').toLowerCase().indexOf('garagem') >= 0)""")
    pg.evaluate("(i) => document.querySelectorAll('#hub .hb-tela.on .hb-bt')[i].click()", max(0, idx))
    espera(pg, "() => document.querySelectorAll('#garagem .gar-card').length > 3", 120, "cards")
    time.sleep(2.0)
    print("ANTES: ", pg.evaluate(MEDE), flush=True)

    with open(SKIN) as f:
        pg.evaluate(f.read())
    time.sleep(1.5)
    print("\nDEPOIS:", pg.evaluate(MEDE), flush=True)
    tirar(pg, "13-garagem-proposta.png")

    # teclado na garagem: seta desce a lista, Enter abre a prévia
    pg.evaluate("() => { const c = document.querySelector('#garagem .gar-card'); if (c) c.focus(); }")
    seq = []
    for i in range(4):
        pg.keyboard.press("ArrowDown" if i else "Tab")
        time.sleep(0.25)
        seq.append(pg.evaluate("() => document.activeElement ? (document.querySelector('.gc-nome') && '') || (document.activeElement.textContent||'').replace(/\\s+/g,' ').trim().slice(0,26) : null"))
    print("FOCO NA GARAGEM:", seq, flush=True)
    print("teclado seta moveu:", len(set(seq)) > 1, flush=True)
    b.close()
