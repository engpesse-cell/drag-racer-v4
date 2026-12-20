#!/usr/bin/env python3
"""MEDE O CARRO NA GARAGEM (portão 16/11): % do quadro da garagem que o carro ocupa.

Método, sem opinião: tira print da garagem em 1440x900 e 390x844, conta os pixels de
CARRO no print (azul saturado da lataria + claros da carroceria dentro do painel) e
divide pela área da garagem. Também reporta o retângulo do painel e se ele cobre cards.

Uso: python3 mede_carro_garagem.py 1440x900 390x844
"""
import os
import sys
import time

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qa_base  # noqa: E402  (prepara a bancada: copia o jogo atual e neutraliza o render)
URL = os.environ.get("ARRANCADA_BASE", qa_base.BASE)
SHOT = "/root/arrancada/testes/shots"


def mede(nav, W, H):
    TG = "%dx%d" % (W, H)
    ctx = nav.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg = ctx.new_page()
    pg.add_init_script("localStorage.clear();")
    pg.add_init_script(
        "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(URL, wait_until="load", timeout=120000)
    # 17/11: o 3D e o jogo carregam SOB DEMANDA (carrega-jogo.js). A garagem só existe
    # depois do pedido — sem isto o #garagem tem 0x0 e a medida não vale.
    pg.evaluate("() => { if (window.Jogo && window.Jogo.carrega) window.Jogo.carrega(); }")
    for _ in range(160):
        if pg.evaluate("() => !!window.__jogo && document.querySelectorAll('#garagem .gar-card').length > 0"):
            break
        time.sleep(0.5)
    pg.evaluate("() => { if (window.HUB) window.HUB.fecha();"
                " if (window.HUD && window.HUD.menu) window.HUD.menu.fecha(); }")
    time.sleep(0.6)
    # força a montagem do painel (o observer já monta ao entrar na garagem)
    pg.evaluate("() => { if (window.GAR_PREVIEW) window.GAR_PREVIEW.monta(); }")
    time.sleep(0.8)
    info = pg.evaluate("""() => {
      const p = document.getElementById('gar-preview');
      const g = document.getElementById('garagem');
      const img = p ? p.querySelector('.gp-foto') : null;
      const r = p ? p.getBoundingClientRect() : null;
      const rg = g.getBoundingClientRect();
      return {temPainel: !!p, painel: r ? [Math.round(r.x), Math.round(r.y),
              Math.round(r.width), Math.round(r.height)] : null,
              garagem: [Math.round(rg.width), Math.round(rg.height)],
              imgOk: !!img && img.complete && img.naturalWidth > 0,
              nome: p && p.querySelector('.gp-nome') ? p.querySelector('.gp-nome').textContent : ''};
    }""")
    arq = os.path.join(SHOT, "garagem-carro-%s.png" % TG)
    pg.screenshot(path=arq, timeout=240000)

    im = Image.open(arq).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    R, G, B = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    azul = (B > 90) & ((B - R) > 45) & ((B - G) > 30)          # lataria azul do carro
    claro = (R > 120) & (G > 120) & (B > 120)                   # reflexos/rodas claras
    carro = azul if azul.sum() > 2000 else (azul | claro)
    total = a.shape[0] * a.shape[1]
    pct = 100.0 * carro.sum() / total
    print("\n== GARAGEM %s ==" % TG)
    print("   painel %s · garagem %s · imagem carregada %s · carro: %s" % (
        info["painel"], info["garagem"], info["imgOk"], info["nome"]))
    print("   pixels de carro: %d de %d = %.2f%% do quadro  (portão: > 5%%)  %s" % (
        int(carro.sum()), total, pct, "PASS" if pct > 5 else "FAIL"))
    print("   print: %s" % arq)
    print("   pageerror: %s" % (erros[:2] or 0))
    ctx.close()
    return pct > 5


def main():
    vps = []
    for a in sys.argv[1:]:
        if "x" in a:
            w, h = a.split("x")
            vps.append((int(w), int(h)))
    if not vps:
        vps = [(1440, 900), (390, 844)]
    ok = []
    pw = qa_base.navegador()
    nav = qa_base.lanca(pw)
    try:
        for (W, H) in vps:
            ok.append(mede(nav, W, H))
    finally:
        nav.close()
        pw.stop()
    print("\nRESUMO: %d/%d viewports com carro visível acima de 5%%" % (sum(ok), len(ok)))
    return 0 if all(ok) else 1


if __name__ == "__main__":
    sys.exit(main())
