#!/usr/bin/env python3
"""diag_paths.py — os DOIS caminhos do dono: VER EM 3D (garagem) e Loja->palco.
Mede quando o CARRO entra em cena, qual o enquadramento, e por que o clique
do Playwright falha (mensagem exata)."""
import json
import math
import time
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
VW, VH = 1280, 800


def estado(pg):
    return pg.evaluate("""() => { const j = window.__jogo; if (!j) return null; const e = j.estado();
      return {estado: e.estado, carro: e.carro, fps: e.fps,
              e3: window.__expo3d ? {carro: window.__expo3d.carro, comp: window.__expo3d.comp,
                                     dist: window.__expo3d.dist, fov: window.__expo3d.fov} : null,
              frame: window.__renderer ? window.__renderer.info.render.frame : null}; }""")


def espera_carro(pg, limite_s=45):
    t0 = time.time()
    hist = []
    while time.time() - t0 < limite_s:
        st = estado(pg)
        hist.append((round(time.time() - t0, 1), st and st.get("estado"), st and st.get("carro"),
                     st and st.get("e3") and st["e3"].get("dist")))
        if st and st.get("carro"):
            return round(time.time() - t0, 1), st, hist[-6:]
        pg.wait_for_timeout(1000)
    return None, estado(pg), hist[-6:]


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": VW, "height": VH})
    pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:160]))
    pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(1500)
    pg.click("#hub [data-tela='login'] .hb-bt")
    pg.wait_for_timeout(600)
    pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')")
    pg.wait_for_timeout(600)

    # ---------- caminho A: VER EM 3D na garagem
    t = time.time()
    pg.click("#hub [data-tela='garagem'] .hb-card .hb-bt-mini", timeout=15000)
    for _ in range(60):
        if pg.evaluate("() => !!window.__renderer"):
            break
        pg.wait_for_timeout(250)
    boot = round(time.time() - t, 2)
    print("A) VER EM 3D: renderer em %ss · esperando o CARRO entrar em cena..." % boot)
    sec, st, hist = espera_carro(pg, 45)
    print("A) carro em cena em %ss · estado=%s" % (sec, json.dumps(st, ensure_ascii=False)[:200]))
    print("A) amostras:", hist)

    # ---------- caminho B: Loja -> carro -> palco
    print("\nB) Loja -> toque no carro -> palco")
    pg.evaluate("() => HUB.abre('loja')")
    pg.wait_for_timeout(600)
    t = time.time()
    try:
        pg.click("#hub [data-tela='loja'] .hb-grid .hb-bt, #hub [data-tela='loja'] .hb-grade .hb-bt", timeout=8000)
    except Exception as e:
        print("B) clique Playwright na loja falhou:", str(e)[:150])
        pg.evaluate("() => document.querySelector('#hub [data-tela=\"loja\"] .hb-bt').click()")
    print("B) estado:", json.dumps(estado(pg), ensure_ascii=False)[:180])
    sec, st, hist = espera_carro(pg, 45)
    print("B) carro em cena em %ss · %s" % (sec, json.dumps(st, ensure_ascii=False)[:220]))
    print("B) amostras:", hist)

    # ---------- enquadramento com o carro em cena
    e3 = pg.evaluate("() => window.__expo3d || null")
    print("\nexpo3d:", json.dumps(e3, ensure_ascii=False))
    if e3 and e3.get("dist"):
        dist, fov = e3["dist"], math.radians(e3["fov"] or 32)
        for alt, comp, larg in [(1.23, e3.get("comp") or 4.53, 1.96)]:
            fv = alt / (2 * dist * math.tan(fov / 2))
            fh = max(comp, larg) / (2 * dist * math.tan(fov / 2) * (VW / VH))
            print("C2 conta: alt %.2f comp %.2f dist %.2f fov %.1f -> %.1f%% do quadro" % (
                alt, comp, dist, e3["fov"], 100 * fv * fh))

    try:
        pg.screenshot(path="/tmp/regente_palco.png", timeout=90000, animations="disabled")
        try:
            from PIL import Image
            im = Image.open("/tmp/regente_palco.png").convert("RGB")
            w, h = im.size
            px = im.load()
            am = tot = 0
            for y in range(0, h, 2):
                for x in range(0, w, 2):
                    R, G, B = px[x, y]
                    tot += 1
                    if R > 110 and G > 80 and B < 90 and R - B > 60 and G - B > 30:
                        am += 1
            print("captura ok · pixels do corpo (amarelo) = %.1f%%" % (100 * am / tot))
        except Exception as e:
            print("captura ok, análise falhou:", e)
    except Exception as e:
        print("screenshot falhou:", str(e)[:200])

    # ---------- erro exato do clique no ← VOLTAR
    print("\n== clique ← VOLTAR (mensagem exata do Playwright)")
    pg.evaluate("() => HUB.abre('garagem')")
    pg.wait_for_timeout(800)
    try:
        pg.click("#hub .hb-tela.on .hb-voltar", timeout=6000)
        print("clicou ok")
    except Exception as e:
        print("EXC:", str(e)[:500])
    print("HUB.atual:", pg.evaluate("() => HUB.atual()"))

    # clique por coordenada (o que o dedo do dono faz)
    xy = pg.evaluate("""() => { const b = document.querySelector('#hub .hb-tela.on .hb-voltar');
        const r = b.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; }""")
    antes = pg.evaluate("() => HUB.atual()")
    t = time.time()
    pg.mouse.click(xy[0], xy[1])
    pg.wait_for_timeout(400)
    print("clique por coordenada em %s: %s -> %s em %sms" % (
        xy, antes, pg.evaluate("() => HUB.atual()"), round((time.time() - t) * 1000)))
    b.close()
