#!/usr/bin/env python3
"""MEDE A TARJA LATERAL NO RENDER REAL (Designer de Interface).

O lab tem renderer neutralizado -> nao pinta pixel, entao nao prova cor. Este
script serve a pagina REAL (WebGL por software, lenta) e le as COLUNAS de pixel
da borda esquerda/direita contra o miolo do quadro.

Uso: python3 sonda_tarja_pixel.py 1440x900 [390x844]
Saida: brilho medio das colunas de borda, do miolo, e a largura da faixa escura.
"""
import os
import shutil
import sys
import time

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = "/root/arrancada"
WWW = "/var/www/bancada"
DEST = os.path.join(WWW, "_ui_tarja")
BASE = "http://127.0.0.1:8932/_ui_tarja/index.html"
SHOT = "/root/arrancada/testes/shots"
ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--mute-audio", "--autoplay-policy=no-user-gesture-required",
]


def prepara():
    os.makedirs(DEST, exist_ok=True)
    for nome in os.listdir(RAIZ):
        if nome.endswith((".js", ".json", ".html")):
            shutil.copy2(os.path.join(RAIZ, nome), os.path.join(DEST, nome))
    link = os.path.join(DEST, "models")
    if not os.path.exists(link):
        os.symlink(os.path.join(WWW, "models"), link)
    os.makedirs(SHOT, exist_ok=True)


def espera(pg, js, timeout=180, desc=""):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.25)
    raise RuntimeError("timeout esperando " + (desc or js[:60]))


def analisa(caminho, nome):
    im = Image.open(caminho).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    lum = a.mean(axis=2)
    H, W = lum.shape
    # faixa vertical sem HUD: do topo do topo-HUD até o começo do painel de baixo
    y0, y1 = int(H * 0.26), int(H * 0.70)
    faixa = lum[y0:y1, :]
    col = faixa.mean(axis=0)                    # brilho medio por coluna
    def borda(n):
        return float(col[:n].mean()), float(col[-n:].mean())
    centro = float(col[int(W * 0.35):int(W * 0.65)].mean())
    # largura da tarja: colunas seguidas a partir da borda com brilho < 12/255
    def larg(n, invertido=False):
        k = 0
        seq = col[::-1] if invertido else col
        while k < n and seq[k] < 12:
            k += 1
        return k
    e40, d40 = borda(40)
    le, ld = larg(W // 3), larg(W // 3, True)
    print(f"\n=== {nome} {W}x{H} (colunas do meio do quadro, y {y0}-{y1}) ===")
    print(f"  brilho medio  esq(40px) {e40:6.1f} · centro {centro:6.1f} · dir(40px) {d40:6.1f}")
    print(f"  faixa preta   esq {le} px · dir {ld} px  (limiar <12/255)")
    print(f"  razao         esq/centro {e40 / max(centro, 1e-6):.3f} · dir/centro {d40 / max(centro, 1e-6):.3f}")


def main():
    vps = []
    for a in sys.argv[1:]:
        if "x" in a:
            w, h = a.split("x")
            vps.append((int(w), int(h)))
    if not vps:
        vps = [(1440, 900)]
    prepara()
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=ARGS)
        for (w, h) in vps:
            ctx = nav.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
            pg = ctx.new_page()
            pg.add_init_script(
                "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
            erros = []
            pg.on("pageerror", lambda e: erros.append(str(e)))
            pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
            t0 = time.time()
            pg.goto(BASE, wait_until="load", timeout=120000)
            espera(pg, "() => !!(window.__jogo && window.HUD)", timeout=180, desc="boot")
            espera(pg, "() => document.getElementById('garagem').classList.contains('on')",
                   timeout=240, desc="garagem")
            pg.evaluate("() => window.__jogo.escolhe(window.__jogo.catalogo().find(c => c.tem).id)")
            espera(pg, "() => document.getElementById('hud').classList.contains('on')",
                   timeout=240, desc="hud")
            espera(pg, "() => (window.__quadros || 0) >= 3", timeout=420, desc="3 quadros")
            time.sleep(1.0)
            cam = pg.evaluate("""() => ({cam: window.__jogo.estado().camera,
                buf: [document.getElementById('pista3d').width,
                      document.getElementById('pista3d').height],
                css: [document.getElementById('pista3d').clientWidth,
                      document.getElementById('pista3d').clientHeight]})""")
            arq = os.path.join(SHOT, f"tarja-{w}x{h}.png")
            pg.screenshot(path=arq, timeout=300000)
            print(f"\n[{w}x{h}] boot+3 quadros em {time.time() - t0:.0f}s · {cam} · {arq}")
            analisa(arq, "medido")
            graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
            print(f"  pageerror: {len(graves)} {graves[:2]}")
            ctx.close()
        nav.close()


if __name__ == "__main__":
    main()
