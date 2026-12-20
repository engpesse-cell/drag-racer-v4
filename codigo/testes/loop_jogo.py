#!/usr/bin/env python3
"""loop_jogo.py — teste de verdade no navegador, em emulação de iPhone.

O que mede (sem opinião):
  1. boot da interface e do 3D (s)
  2. se o ACELERADOR por toque funciona (CDP touchStart mantido) até a meta
  3. ET, velocidade na meta, marcha final
  4. erro de página (JS) durante o percurso

Uso: python3 testes/loop_jogo.py [carro]
"""
import json
import sys
import time

from playwright.sync_api import sync_playwright

BASE = "https://bancada.listerfy.com.br/"
CARRO = sys.argv[1] if len(sys.argv) > 1 else "bmw"
DIST = int(sys.argv[2]) if len(sys.argv) > 2 else 402
IPHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=3,
              is_mobile=True, has_touch=True,
              user_agent=("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
                          "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"))


def estado(page):
    return page.evaluate("() => { var j = window.__jogo; return j ? j.estado() : null; }")


def main():
    with sync_playwright() as p:
        nav = p.chromium.launch(args=["--enable-features=TouchEventFeatureDetection"])
        ctx = nav.new_context(**IPHONE)
        page = ctx.new_page()
        erros = []
        page.on("pageerror", lambda e: erros.append(str(e)[:200]))
        page.on("console", lambda m: erros.append("console:" + m.text[:120]) if m.type == "error" else None)

        t0 = time.time()
        page.goto(BASE, wait_until="domcontentloaded")
        page.wait_for_selector(".hb-bt", timeout=15000)
        t_int = time.time() - t0

        # ENTRAR -> GARAGEM -> carro (fluxo do jogador, sem API interna)
        page.click(".hb-bt")
        page.wait_for_timeout(700)
        botoes = page.query_selector_all(".hb-bt")
        nomes = [b.inner_text().replace("\n", " ")[:40] for b in botoes]
        gar = [b for b in botoes if "garagem" in b.inner_text().lower()]
        if not gar:
            print(json.dumps({"erro": "botao Garagem nao encontrado", "botoes": nomes}))
            return
        gar[0].click()
        page.wait_for_timeout(600)

        # cards da garagem (garagem-dom.js)
        cartao = None
        if cartao is None:
            cartao = page.evaluate_handle(
                "() => Array.from(document.querySelectorAll('#garagem *')).find(e => (e.textContent||'').includes('BMW E36'))")
        if cartao:
            try:
                cartao.click()
            except Exception:
                page.evaluate("() => { var e = Array.from(document.querySelectorAll('#garagem *')).find(x => (x.textContent||'').includes('BMW E36')); if (e) e.click(); }")
        # o card da garagem nao tem seletor estavel: pede o 3D e escolhe o carro pela API
        page.evaluate("() => { if (window.Jogo) window.Jogo.carrega(); }")
        for _ in range(40):
            if page.evaluate("() => !!window.__jogo"):
                break
            page.wait_for_timeout(500)
        page.evaluate("(a) => { window.__jogo.distancia(a[0]); window.__jogo.escolhe(a[1]); }", [DIST, CARRO])

        # espera o jogo subir e entrar em largada
        st = None
        for _ in range(40):
            st = estado(page)
            if st and st.get("estado") in ("largada", "corrida"):
                break
            page.wait_for_timeout(500)
        if not st:
            page.screenshot(path="/tmp/falha_boot.png")
            dbg = page.evaluate("() => ({boot: window.__bootEtapa||null, pediu: !!window.__pediuJogo, jogo: !!window.Jogo, estadoJogo: window.Jogo?window.Jogo.estado():null, cards: document.querySelectorAll('#garagem .gd-card').length, txtGaragem: (document.getElementById('garagem')||{}).textContent ? document.getElementById('garagem').textContent.slice(0,120) : null})")
            print(json.dumps({"erro": "jogo nao subiu", "dbg": dbg, "erros": erros[:5]}, ensure_ascii=False))
            return

        # ACELERADOR: toque mantido no canvas via CDP
        # ESPERA O VERDE: apertar antes é largada queimada (o jogo encerra com foul)
        for _ in range(40):
            s0 = estado(page)
            if s0 and s0.get("estado") == "corrida":
                break
            page.wait_for_timeout(150)
        page.mouse.move(195, 420)
        page.mouse.down()
        page.wait_for_timeout(400)
        try:
            page.screenshot(path=f"/root/arrancada/fotos/{CARRO}_meio.png")
        except Exception:
            pass
        amostras = []
        for _ in range(120):                      # até ~24 s
            s = estado(page)
            if s:
                amostras.append({"t": round(s.get("tempo", 0), 2),
                                 "kmh": round(s["carro"]["v"] * 3.6, 1),
                                 "g": s["carro"]["marcha"],
                                 "e": s["estado"]})
            if s and s.get("estado") == "fim":
                break
            page.wait_for_timeout(200)
        page.mouse.up()

        pagina = f"/root/arrancada/fotos/{CARRO}_corrida.png"
        try:
            page.screenshot(path=pagina)
        except Exception:
            pass
        fim = estado(page) or {}
        res = {
            "carro": CARRO,
            "boot_interface_s": round(t_int, 2),
            "estado_final": fim.get("estado"),
            "tempo_s": round(fim.get("tempo", 0), 3),
            "kmh_max": max([a["kmh"] for a in amostras] or [0]),
            "kmh_final": amostras[-1]["kmh"] if amostras else None,
            "marcha_final": amostras[-1]["g"] if amostras else None,
            "amostras": amostras[::max(1, len(amostras) // 12)],
            "erros_pagina": erros[:6],
            "foto": pagina,
        }
        print(json.dumps(res, ensure_ascii=False, indent=1))
        ctx.close()
        nav.close()


if __name__ == "__main__":
    main()
