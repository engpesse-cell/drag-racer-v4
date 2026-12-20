#!/usr/bin/env python3
"""Só as telas de CORRIDA, PAUSA e RESULTADO (as 8 do hub já estão em shots/desktop).

A captura anterior morreu em "timeout esperando corrida": clicar PISTA no hub abre a
PRÉ-CORRIDA, não a corrida — precisa de um segundo clique. Aqui eu entro pela API do
jogo (`__jogo.escolhe`) para a tela existir, e capturo o que o jogador vê.
"""
import os
import time

from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots", "desktop")
ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--mute-audio"]


def espera(pg, js, timeout=240, desc=""):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.3)
    raise RuntimeError("timeout " + (desc or js[:50]))


def tirar(pg, nome):
    """Print pela CDP: o `page.screenshot` do Playwright estoura 30 s nesta cena (o laço
    3D não deixa a página 'estável'). A CDP captura o quadro como ele está."""
    import base64
    caminho = os.path.join(OUT, nome)
    try:
        cdp = pg.context.new_cdp_session(pg)
        r = cdp.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        with open(caminho, "wb") as f:
            f.write(base64.b64decode(r["data"]))
    except Exception as e:
        print("   cdp falhou (%s); tentando playwright com 90 s" % e, flush=True)
        pg.screenshot(path=caminho, timeout=90000)
    print("   %s (%d B)" % (nome, os.path.getsize(caminho)), flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
    pg.goto(URL, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.HUB && window.Jogo)", 120, "hub")
    pg.evaluate("() => window.Jogo.carrega()")
    espera(pg, "() => !!window.__jogo", 300, "3D")
    print("3D pronto", flush=True)

    # o carro que o jogo considera jogável
    cid = pg.evaluate("() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0]; return c && c.id; }")
    print("carro:", cid, flush=True)
    pg.evaluate("(id) => { window.HUB.fecha(); window.__jogo.escolhe(id); }", cid)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 240, "corrida")
    print("corrida iniciada:", pg.evaluate("() => window.__jogo.estado().estado"), flush=True)

    # deixa a árvore de largada correr e o carro sair
    pg.evaluate("() => window.__jogo.gas(true)")
    time.sleep(6)
    tirar(pg, "09-corrida.png")
    print("09-corrida.png", flush=True)

    # PAUSA
    pg.keyboard.press("Escape")
    time.sleep(1.5)
    tirar(pg, "10-pausa.png")
    print("10-pausa.png pausa aberta=%s" % pg.evaluate(
        "() => window.HUD ? window.HUD.pausa.aberta() : null"), flush=True)
    pg.keyboard.press("Escape")
    time.sleep(1.0)

    # RESULTADO (leva a linha de chegada para 1 m: fecha a prova)
    pg.evaluate("() => window.__jogo.distancia(1)")
    espera(pg, "() => document.getElementById('res').classList.contains('on')", 90, "resultado")
    time.sleep(2.5)
    tirar(pg, "11-resultado.png")
    print("11-resultado.png", flush=True)
    print("pageerror:", erros[:3], flush=True)
    b.close()
