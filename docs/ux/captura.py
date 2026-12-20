#!/usr/bin/env python3
"""CAPTURA DE TODAS AS TELAS PARA A REVISÃO DE UX/UI (Diretor de Arte, 18/11).

Abre o build NO AR (https://bancada.listerfy.com.br/), caminha pelo roteiro do jogador
e salva UM PNG por tela, em 1440x900 e 390x844. Também despeja o texto visível de cada
tela (para a revisão olhar rótulo, microcopy e estado), em telas.json.

Uso: python3 captura.py [desktop|celular|ambos]
Saída: conhecimento/ux/shots/<desktop|celular>/NN-tela.png + telas.json
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

URL = os.environ.get("ARRANCADA_UX_URL", "https://bancada.listerfy.com.br/")
OUT = os.path.dirname(os.path.abspath(__file__))
ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--mute-audio",
        "--autoplay-policy=no-user-gesture-required"]


def espera(pg, js, timeout=120, desc=""):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.2)
    raise RuntimeError("timeout esperando " + (desc or js[:60]))


def texto_da_tela(pg, sel):
    return pg.evaluate("""(s) => {
      const raiz = document.querySelector(s);
      if (!raiz) return {ok:false};
      const vis = (e) => { const c = getComputedStyle(e);
        return c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05; };
      const textos = [], botoes = [];
      raiz.querySelectorAll('*').forEach(function (e) {
        if (!vis(e)) return;
        const t = Array.from(e.childNodes).filter(n => n.nodeType === 3)
          .map(n => n.textContent.trim()).join(' ').trim();
        if (t && t.length > 0 && t.length < 90) textos.push(t);
        if (/^(BUTTON|A)$/.test(e.tagName) || e.getAttribute('role') === 'button') {
          const lbl = (e.innerText || '').replace(/\\s+/g, ' ').trim();
          const q = e.getBoundingClientRect();
          if (lbl) botoes.push({t: lbl.slice(0, 40), w: Math.round(q.width), h: Math.round(q.height)});
        }
      });
      const q = raiz.getBoundingClientRect();
      return {ok:true, caixa:[Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)],
              textos: textos.slice(0, 60), botoes: botoes.slice(0, 30),
              rolagem: {sh: raiz.scrollHeight, ch: raiz.clientHeight}};
    }""", sel)


def tira(pg, pasta, n, nome, sel, dados):
    time.sleep(0.9)
    caminho = os.path.join(pasta, "%02d-%s.png" % (n, nome))
    pg.screenshot(path=caminho)
    dados[nome] = texto_da_tela(pg, sel)
    dados[nome]["_png"] = caminho
    print("   %-24s -> %s" % (nome, os.path.basename(caminho)), flush=True)


def roteiro(pg, ep, pasta):
    d = {}
    # O 3D é SOB DEMANDA (carrega-jogo.js): no boot só existe o hub (DOM).
    espera(pg, "() => !!window.HUB", 90, "hub")
    time.sleep(1.5)

    tira(pg, pasta, 1, "login", "#hub .hb-tela.on", d)

    # ENTRAR
    try:
        pg.locator("#hub .hb-tela.on .hb-bt").first.click(timeout=6000)
    except Exception as e:
        print("   ! ENTRAR: %s" % e, flush=True)
        pg.evaluate("() => window.HUB.abre('menu')")
    time.sleep(1.2)
    tira(pg, pasta, 2, "menu", "#hub .hb-tela.on", d)

    for n, (tela, nome) in enumerate((("dino", "dinamometro"), ("loja", "loja-preparacao"),
                                      ("pre", "pre-corrida"), ("ranking", "ranking"),
                                      ("perfil", "perfil")), start=3):
        try:
            pg.evaluate("(t) => window.HUB.abre(t)", tela)
        except Exception as e:
            print("   ! %s: %s" % (tela, e), flush=True)
        time.sleep(1.4)
        tira(pg, pasta, n, nome, "#hub .hb-tela.on", d)
        pg.evaluate("() => window.HUB.abre('menu')")
        time.sleep(0.8)

    # GARAGEM (clique real) — o 3D entra sob demanda
    pg.evaluate("() => { if (window.Jogo && window.Jogo.carrega) window.Jogo.carrega(); }")
    try:
        espera(pg, "() => !!window.__jogo", 200, "3D")
    except Exception as e:
        print("   ! 3D não montou: %s (etapa=%r)" % (
            e, pg.evaluate("() => window.__bootEtapa || null")), flush=True)
    try:
        idx = pg.evaluate("""() => Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'))
            .findIndex(function (e) { return (e.textContent || '').toLowerCase().indexOf('garagem') >= 0; })""")
        pg.locator("#hub .hb-tela.on .hb-bt").nth(max(0, idx)).click(timeout=6000)
    except Exception as e:
        print("   ! GARAGEM: %s" % e, flush=True)
    time.sleep(2.5)
    tira(pg, pasta, 8, "garagem", "#garagem", d)

    # PISTA -> CORRIDA
    pg.evaluate("() => { try { window.HUD.menu.fecha(); } catch(e){} window.HUB.abre('menu'); }")
    time.sleep(0.8)
    try:
        idx = pg.evaluate("""() => Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'))
            .findIndex(function (e) { return (e.textContent || '').toLowerCase().indexOf('pista') >= 0; })""")
        pg.locator("#hub .hb-tela.on .hb-bt").nth(max(0, idx)).click(timeout=6000)
    except Exception as e:
        print("   ! PISTA: %s" % e, flush=True)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 180, "corrida")
    time.sleep(2.5)
    tira(pg, pasta, 9, "corrida", "#hud", d)

    # PAUSA
    pg.keyboard.press("Escape")
    time.sleep(1.0)
    tira(pg, pasta, 10, "pausa", "#pausa", d)
    pg.keyboard.press("Escape")
    time.sleep(0.8)

    # RESULTADO (fecha a prova: leva a linha de chegada para 1 m)
    try:
        pg.evaluate("() => window.__jogo.distancia(1)")
        pg.evaluate("() => window.__jogo.gas(true)")
        espera(pg, "() => document.getElementById('res').classList.contains('on')", 60, "resultado")
        time.sleep(2.0)
    except Exception as e:
        print("   ! RESULTADO: %s" % e, flush=True)
    tira(pg, pasta, 11, "resultado", "#res", d)
    return d


def main():
    quais = [a for a in sys.argv[1:] if a in ("desktop", "celular")] or ["desktop", "celular"]
    todas = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=ARGS)
        for ep in quais:
            cel = ep == "celular"
            vp = {"width": 390, "height": 844} if cel else {"width": 1440, "height": 900}
            ctx = b.new_context(viewport=vp, device_scale_factor=1,
                                has_touch=cel, is_mobile=cel)
            pg = ctx.new_page()
            erros = []
            pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
            pasta = os.path.join(OUT, "shots", ep)
            os.makedirs(pasta, exist_ok=True)
            pg.goto(URL, wait_until="load", timeout=120000)
            try:
                todas[ep] = roteiro(pg, ep, pasta)
            except Exception as e:
                print("  !! roteiro %s: %s: %s" % (ep, type(e).__name__, e), flush=True)
                todas[ep] = {"erro": "%s: %s" % (type(e).__name__, e)}
            todas[ep]["_pageerror"] = erros
            print("  %s: %d telas, %d pageerror" % (ep, len(todas[ep]) - 1, len(erros)), flush=True)
            ctx.close()
        b.close()
    with open(os.path.join(OUT, "telas.json"), "w") as f:
        json.dump(todas, f, indent=1, ensure_ascii=False)
    print("OK -> %s/telas.json" % OUT)


if __name__ == "__main__":
    main()
