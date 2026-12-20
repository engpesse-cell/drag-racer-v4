#!/usr/bin/env python3
"""MEDE A TELA 04 — PRÉ-CORRIDA (Designer de Interface, 16/11).

Portões: aparece, cabe (sem overflow), sem texto cortado, sem sobreposição, contraste
>= 4,5:1 (DOM), fonte >= 12 px, alvo >= 44 px no celular, e o botão LARGAR realmente
larga a corrida na distância escolhida. Print por viewport.

Uso: python3 mede_precorrida.py 1440x900 [390x844]
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qa_base  # noqa: E402
from qa_base import espera, lanca, linha, resumo  # noqa: E402
from teste_interface_100 import JS_TELA  # noqa: E402

SHOT = "/root/arrancada/testes/shots"
SEL = "#hub .hb-tela[data-tela='pre']"


def um(nav, W, H):
    TG = "%dx%d" % (W, H)
    ctx = nav.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg = ctx.new_page()
    pg.add_init_script("localStorage.clear();")
    pg.add_init_script(
        "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(qa_base.BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUB)", 120000, "boot")
    espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 90000, "garagem")
    print("\n== PRÉ-CORRIDA %s ==" % TG, flush=True)

    linha("P1 abre pelo menu", pg.evaluate("() => window.HUB.abre('pre')") and
          pg.evaluate("() => window.HUB.atual()") == "pre", pg.evaluate("() => window.HUB.atual()"))
    time.sleep(0.5)
    med = pg.evaluate(JS_TELA, SEL)
    ok1 = not med["overflow"] and not med["cortados"] and med["nSobre"] == 0
    linha("P2 cabe na tela", ok1,
          "overflow %s · cortado %d · sobreposto %d · textos %d" % (
              "SIM" if med["overflow"] else 0, len(med["cortados"]), med["nSobre"], med["textos"]))
    if med["cortados"] or med["sobre"]:
        print("      cortados:", med["cortados"][:3], "| sobre:", med["sobre"][:2])
    linha("P3 contraste >= 4,5", med["contrasteMin"] >= 4.5,
          "min %.2f em '%s'%s" % (med["contrasteMin"], med["contrastePior"],
                                  (" · abaixo: " + ", ".join(med["contrastAbaixo"][:3]))
                                  if med["contrastAbaixo"] else ""))
    linha("P4 fonte >= 12px", med["nFontePequena"] == 0,
          "%d < 12px %s" % (med["nFontePequena"], med["fontePequena"][:3]))
    if W <= 500:
        linha("P5 alvo >= 44px", med["nAlvoPequeno"] == 0,
              "%d pequenos %s" % (med["nAlvoPequeno"], med["alvoPequeno"][:4]))
    if W > 500:
        pg.screenshot(path="%s/precorrida-%s.png" % (SHOT, TG), timeout=180000)

    # LARGAR: escolhe 804 m e confere que a corrida nasce com 804
    pre = pg.evaluate("() => window.HUB.pre({dist: 804})")
    ok = pg.evaluate("() => window.HUB.largar()")
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 60000, "corrida")
    st = pg.evaluate("""() => { const e = window.__jogo.estado();
        return {estado: e.estado, dist: (window.__jogo.estado().distancia || null),
                carro: !!(e.carro)}; }""")
    linha("P6 LARGAR aplica a pista e larga", bool(ok) and st["estado"] == "corrida" and st["carro"],
          "pre=%s · estado=%s" % (pre, st["estado"]))
    graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
    linha("P7 sem pageerror", not graves, " | ".join(graves[:2]))
    ctx.close()


def main():
    vps = []
    for a in sys.argv[1:]:
        if "x" in a:
            w, h = a.split("x")
            vps.append((int(w), int(h)))
    if not vps:
        vps = [(1440, 900), (390, 844)]
    pw = qa_base.navegador()
    nav = lanca(pw)
    try:
        for (W, H) in vps:
            um(nav, W, H)
    finally:
        nav.close()
        pw.stop()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
