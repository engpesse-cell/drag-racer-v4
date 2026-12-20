#!/usr/bin/env python3
"""PORTÃO "AMBIENTES" — navegação completa, medida no build NO AR (espelho _qa_pub).

O dono cobrou os ambientes (dinamômetro, loja, preparação, menu, ranking, perfil) e
disse que "o jogo tem 3 telas". Aqui cada ambiente é ALCANÇADO POR CLIQUE (o caminho
do jogador), medido (overflow, texto cortado, sobreposição, contraste ≥ 4,5:1, alvo
≥ 44 px no celular) e DEVOLVIDO (o voltar tem de cair onde promete).

Ordem do roteiro: login -> menu -> (garagem | dinamômetro | loja | ranking | perfil)
-> pista -> resultado -> volta. Também mede:
  - assets 404 e peso da primeira dobra (a arte do hub é pesada);
  - GLB 1x;
  - pageerror (0).

Uso: python3 teste_ambientes.py [desktop|celular]   (sem argumento = os dois)
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402
import teste_interface as I  # noqa: E402  (MEDIDOR, CONTRASTE, SOBREPOSICAO, clica_ponto)

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_pub/index_lab.html")


def idx_texto(pg, seletor, texto):
    return pg.evaluate("""([s, t]) => Array.from(document.querySelectorAll(s))
        .findIndex(function (e) { return (e.textContent || '').indexOf(t) >= 0; })""",
                       [seletor, texto])


def tela_aberta(pg):
    return pg.evaluate("""() => ({
        hub: document.getElementById('hub') ? document.getElementById('hub').classList.contains('on') : false,
        hubAtual: window.HUB ? window.HUB.atual() : null,
        tela: (function () { const t = document.querySelector('#hub .hb-tela.on');
                            return t ? t.getAttribute('data-tela') : null; })(),
        garagem: document.getElementById('garagem').classList.contains('on'),
        hud: document.getElementById('hud').classList.contains('on'),
        res: document.getElementById('res').classList.contains('on'),
        pausa: window.HUD ? window.HUD.pausa.aberta() : false,
        menuJogo: window.HUD ? window.HUD.menu.aberto() : false })""")


def volta_ao_menu(pg, celular, como):
    """Clica o voltar disponível e diz se caiu no MENU do hub."""
    if como == "voltar":
        i = idx_texto(pg, "#hub .hb-tela.on .hb-voltar", "VOLTAR")
        if i >= 0:
            I.clica_ponto(pg, "#hub .hb-tela.on .hb-voltar", i, celular)
    elif como == "menu-jogo":
        I.clica_ponto(pg, "#bt-menu", None, celular)
    elif como == "menu-hub":
        pg.evaluate("() => window.HUB && window.HUB.abre('menu')")
    time.sleep(0.5)
    return tela_aberta(pg)


def _lum(rgb):
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])


def contraste_pixel(pg, sel, celular, limite=14):
    """Contraste MEDIDO NO PIXEL, para tela com arte de fundo (onde a formula nao vale).

    Para cada trecho de texto: tira um recorte da tela no retangulo do proprio texto,
    pega a COR DOMINANTE do recorte (o fundo; o glifo e' minoria) e calcula a razao
    WCAG contra a cor do texto que o CSS declara.
    """
    import io
    import re
    from collections import Counter

    from PIL import Image

    alvos = pg.evaluate("""(s) => {
      const raiz = document.querySelector(s);
      if (!raiz) return [];
      const out = [];
      raiz.querySelectorAll('*').forEach(function (e) {
        const txt = Array.from(e.childNodes).filter(n => n.nodeType === 3)
          .map(n => n.textContent.trim()).join(' ').trim();
        if (!txt) return;
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
        const q = e.getBoundingClientRect();
        if (q.width < 4 || q.height < 4) return;
        out.push({ txt: txt.slice(0, 24), x: q.left, y: q.top, w: q.width, h: q.height,
                   cor: cs.color, px: parseFloat(cs.fontSize) || 16,
                   negrito: (parseInt(cs.fontWeight, 10) || 400) >= 700 });
      });
      return out.slice(0, 40);
    }""", sel)
    if not alvos:
        return {"n": 0, "falhas": [], "medidos": 0}
    # prioriza os textos que mais parecem rotulo (<= 20 px), que sao a maioria do conteudo
    alvos = sorted(alvos, key=lambda a: a["px"])[:limite]
    falhas, medidos = [], 0
    for a in alvos:
        try:
            png = pg.screenshot(clip={"x": max(0, a["x"]), "y": max(0, a["y"]),
                                      "width": max(4, min(a["w"], 600)),
                                      "height": max(4, min(a["h"], 200))})
            img = Image.open(io.BytesIO(png)).convert("RGB").resize((60, 30))
            cores = Counter()
            for p in img.getdata():
                cores[(p[0] // 12 * 12, p[1] // 12 * 12, p[2] // 12 * 12)] += 1
            fundo = cores.most_common(1)[0][0]
            m = re.match(r"rgba?\(([^)]+)\)", a["cor"] or "")
            if not m:
                continue
            fg = [float(v) for v in m.group(1).split(",")[:3]]
            Lbg, Lfg = _lum(fundo), _lum(fg)
            razao = (max(Lbg, Lfg) + 0.05) / (min(Lbg, Lfg) + 0.05)
            exige = 3.0 if (a["px"] >= 24 or (a["negrito"] and a["px"] >= 18.66)) else 4.5
            medidos += 1
            if razao < exige:
                falhas.append({"txt": a["txt"], "razao": round(razao, 2), "exige": exige,
                               "fundo": "rgb%s" % (fundo,), "px": a["px"]})
        except Exception:
            continue
    falhas.sort(key=lambda f: f["razao"])
    return {"n": len(alvos), "medidos": medidos, "falhas": falhas}


def mede(pg, nome, sel, celular, pixel=False):
    I.mede_tela(pg, nome, sel, celular)
    if pixel:
        cp = contraste_pixel(pg, sel, celular)
        ok = not cp["falhas"]
        linha("%s contraste NO PIXEL >= 4,5:1 (%s)" % (
            nome, "celular" if celular else "desktop"), ok,
            "%d trechos medidos; falhas=%d%s" % (
                cp["medidos"], len(cp["falhas"]),
                ("; pior: " + ", ".join("%s %.2f:1(exige %.1f) fundo %s" % (
                    f["txt"], f["razao"], f["exige"], f["fundo"]) for f in cp["falhas"][:3]))
                if cp["falhas"] else ""))


def roteiro(pg, celular, assets):
    ep = "celular" if celular else "desktop"
    st = tela_aberta(pg)
    linha("ROTA %s login e a porta no boot" % ep, st["tela"] == "login",
          "tela ativa=%s hub=%s" % (st["tela"], st["hub"]))
    mede(pg, "LOGIN", "#hub .hb-tela.on", celular, pixel=True)

    # login -> menu pelo botao ENTRAR
    i = idx_texto(pg, "#hub .hb-tela.on .hb-bt", "ENTRAR")
    I.clica_ponto(pg, "#hub .hb-tela.on .hb-bt", max(0, i), celular)
    st = tela_aberta(pg)
    linha("ROTA %s login -> menu pelo botao ENTRAR" % ep, st["tela"] == "menu",
          "tela ativa=%s" % st["tela"])
    mede(pg, "MENU (hub)", "#hub .hb-tela.on", celular, pixel=True)

    # ---- ambientes do hub: abre por clique, mede, volta por clique
    for alvo, esperado in (("Dinamômetro", "dino"), ("Loja", "loja"),
                           ("Ranking", "ranking"), ("Perfil", "perfil")):
        i = idx_texto(pg, "#hub .hb-tela.on .hb-bt", alvo)
        if i < 0:
            linha("ROTA %s menu -> %s (botao existe)" % (ep, alvo), False,
                  "botao '%s' nao encontrado no menu do hub" % alvo)
            continue
        I.clica_ponto(pg, "#hub .hb-tela.on .hb-bt", i, celular)
        st = tela_aberta(pg)
        nome_tela = {"dino": "DINAMOMETRO", "loja": "LOJA & PREPARACAO",
                     "ranking": "RANKING", "perfil": "PERFIL"}[esperado]
        linha("ROTA %s menu -> %s" % (ep, nome_tela), st["tela"] == esperado,
              "tela ativa=%s" % st["tela"])
        mede(pg, nome_tela, "#hub .hb-tela.on", celular, pixel=True)
        st2 = volta_ao_menu(pg, celular, "voltar")
        linha("ROTA %s %s -> VOLTAR cai no menu" % (ep, nome_tela),
              st2["tela"] == "menu", "depois do voltar: tela=%s" % st2["tela"])

    # ---- garagem: abre pelo hub, e o VOLTAR dela e' o botao MENU do jogo?
    i = idx_texto(pg, "#hub .hb-tela.on .hb-bt", "Garagem")
    I.clica_ponto(pg, "#hub .hb-tela.on .hb-bt", max(0, i), celular, 800)
    st = tela_aberta(pg)
    linha("ROTA %s menu -> GARAGEM" % ep, st["garagem"] and not st["hub"],
          "garagem=%s hub fechado=%s" % (st["garagem"], not st["hub"]))
    mede(pg, "GARAGEM", "#garagem", celular)
    st2 = volta_ao_menu(pg, celular, "menu-jogo")
    caiu = st2["tela"] == "menu"
    linha("ROTA %s GARAGEM -> botao MENU cai no menu do HUB" % ep, caiu,
          "depois do MENU: hub=%s tela=%s menu do jogo aberto=%s" % (
              st2["hub"], st2["tela"], st2["menuJogo"]))
    if not caiu:
        print("      ! o botao MENU da garagem abre a tela antiga do jogo (#menu), "
              "nao o hub (hud.js:422 -> abreMenu)", flush=True)
        pg.evaluate("() => { if (window.HUD.menu.aberto()) window.HUD.menu.fecha(); "
                    "window.HUB.abre('menu'); }")
        time.sleep(0.4)

    # ---- pista: abre pelo hub, mede a corrida, volta pela pausa
    i = idx_texto(pg, "#hub .hb-tela.on .hb-bt", "Pista")
    I.clica_ponto(pg, "#hub .hb-tela.on .hb-bt", max(0, i), celular, 1200)
    try:
        espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000, "verde")
        st = tela_aberta(pg)
        linha("ROTA %s menu -> PISTA (corrida larga)" % ep, st["hud"],
              "estado=%s carro=%s" % (pg.evaluate("() => window.__jogo.estado().estado"),
                                      pg.evaluate("() => window.__jogo.estado().cfg && 'ok'")))
        mede(pg, "CORRIDA", "#hud", celular)
        pg.keyboard.press("Escape")
        time.sleep(0.5)
        mede(pg, "PAUSA", "#pausa", celular)
        I.clica_ponto(pg, "#pausa-gar", None, celular, 700)
        st = tela_aberta(pg)
        linha("ROTA %s PAUSA -> GARAGEM volta" % ep, st["garagem"] and not st["pausa"],
              "garagem=%s pausa=%s" % (st["garagem"], st["pausa"]))
        st = volta_ao_menu(pg, celular, "menu-hub")
        linha("ROTA %s GARAGEM -> MENU(HUB) funciona pelo HUB.abre" % ep,
              st["tela"] == "menu", "tela=%s" % st["tela"])
    except Exception as e:
        linha("ROTA %s menu -> PISTA" % ep, False, "%s: %s" % (type(e).__name__, e))
        pg.evaluate("() => window.HUB && window.HUB.abre('menu')")

    # ---- resultado: corrida completa (o caminho real, com o carro com carro)
    try:
        pg.evaluate("() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0];"
                    " window.HUB.fecha(); window.__jogo.escolhe(c.id); }")
        espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000, "verde")
        pg.evaluate("() => window.__jogo.gas(true)")
        t = time.time() + 70
        while time.time() < t:
            s = pg.evaluate("""() => { const e = window.__jogo.estado();
                return { estado: e.estado, rpm: e.carro && e.carro.rpm,
                         marcha: e.carro && e.carro.marcha,
                         max: e.cfg && e.cfg.marchas.length, red: e.cfg && e.cfg.redline }; }""")
            if s["estado"] in ("fim", "garagem"):
                break
            if s["rpm"] and s["max"] and s["marcha"] < s["max"] and s["red"] \
                    and s["rpm"] > s["red"] * 0.96:
                pg.evaluate("(n) => window.__jogo.marcha(n)", s["marcha"] + 1)
            time.sleep(0.05)
        pg.evaluate("() => window.__jogo.gas(false)")
        espera(pg, "() => document.getElementById('res').classList.contains('on')", 25000, "res")
        time.sleep(2.8)
        mede(pg, "RESULTADO", "#res", celular)
        I.clica_ponto(pg, "#res-garagem", None, celular, 700)
        st = tela_aberta(pg)
        linha("ROTA %s RESULTADO -> GARAGEM volta" % ep, st["garagem"] and not st["res"],
              "garagem=%s resultado aberto=%s" % (st["garagem"], st["res"]))
    except Exception as e:
        linha("ROTA %s RESULTADO" % ep, False, "%s: %s" % (type(e).__name__, e))

    # ---- peso da primeira dobra
    perf = pg.evaluate("""() => {
        const rs = performance.getEntriesByType('resource');
        let bytes = 0, imgs = 0, imgBytes = 0, maior = {n: '', kb: 0}, js = 0;
        rs.forEach(function (r) {
          const b = r.transferSize || r.encodedBodySize || 0;
          bytes += b;
          const n = r.name.split('/').pop().split('?')[0];
          if (/\\.(png|jpg|jpeg|webp)$/i.test(n)) { imgs++; imgBytes += b; }
          if (/\\.js$/i.test(n)) js += b;
          if (b > maior.kb * 1024) maior = { n: n, kb: Math.round(b / 1024) };
        });
        const nav = performance.getEntriesByType('navigation')[0] || {};
        return { kb: Math.round(bytes / 1024), js: Math.round(js / 1024),
                 imgs: imgs, imgKb: Math.round(imgBytes / 1024), maior: maior,
                 load: Math.round(nav.loadEventEnd || 0),
                 domInt: Math.round(nav.domInteractive || 0) };
    }""")
    print("      PESO %s: %d KB no total (%d KB js, %d KB em %d imagens) · maior=%s %d KB · "
          "DOM interativo %d ms · load %d ms" % (
              ep, perf["kb"], perf["js"], perf["imgKb"], perf["imgs"],
              perf["maior"]["n"], perf["maior"]["kb"], perf["domInt"], perf["load"]), flush=True)
    if assets:
        ruins = [a for a in assets if a[1] >= 400]
        linha("ASSETS %s sem 404" % ep, not ruins,
              "%d respostas, %d com erro %s" % (len(assets), len(ruins), ruins[:4]))


def main():
    alvos = [a for a in sys.argv[1:] if a in ("desktop", "celular")] or ["desktop", "celular"]
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            for alvo in alvos:
                celular = alvo == "celular"
                pg, erros, c = I.ctx(nav, celular)
                assets = []
                pg.on("response", lambda r: assets.append(
                    [r.url.split("/")[-1][:28], r.status]))
                try:
                    # recarrega para capturar as respostas desde o inicio
                    pg.reload(wait_until="load")
                    espera(pg, "() => !!(window.__jogo && window.HUB)", 120000, "boot")
                    time.sleep(0.5)
                    roteiro(pg, celular, assets)
                    linha("SEM erro de JS (%s)" % alvo, not erros, "; ".join(erros[:3]))
                except Exception as e:
                    linha("ROTEIRO %s abortou" % alvo, False, "%s: %s" % (type(e).__name__, e))
                finally:
                    c.close()
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
