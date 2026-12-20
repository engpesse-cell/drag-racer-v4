#!/usr/bin/env python3
"""PORTÃO "JOGO 100% INTERFACE/VISUAL/INFRA" — medido no build servido à bancada.

Escopo do dono (16/11 13:1x): carro congelado. Aqui só o que a tela e a infra entregam.

1) ROTEIRO CLICADO em desktop 1440x900 e celular 390x844, tela por tela
   (menu, garagem, corrida, resultado, pausa): overflow, texto cortado,
   sobreposicao de alvos, contraste WCAG e alvo de toque >= 44 px.
2) BOTOES: inventario + hover, foco, ativo e foco visivel por teclado (Tab).
3) ESTADOS: carregando, erro, sem audio, offline — existe? prova.
4) CARREGAMENTO: cada .glb 1x em 2 corridas, peso e tempo da primeira dobra.

O laço de 10 min sem pageerror fica em teste_10min.py (roda em paralelo).

Uso: python3 teste_interface.py
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402
from teste_prontidao import MEDIDOR  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_jogo/index_lab.html")
CFG = "arrancada.cfg.v1"

TELAS = [
    ("MENU", "#menu"),
    ("GARAGEM", "#garagem"),
    ("RESULTADO", "#res"),
    ("CORRIDA", "#hud"),
    ("PAUSA", "#pausa"),
]

CONTRASTE = """
(seletor) => {
  const raiz = document.querySelector(seletor);
  if (!raiz) return null;
  const lum = (r, g, b) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const parse = (s) => {
    const m = (s || '').match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(',').map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const fundoDe = (el) => {
    let e = el, alcance = 0;
    while (e && alcance++ < 12) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { imagem: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0.85) return c;
      e = e.parentElement;
    }
    return { r: 0, g: 0, b: 0, a: 1, presumido: true };
  };
  const alvos = [];
  raiz.querySelectorAll('*').forEach(function (e) {
    const texto = Array.from(e.childNodes)
      .filter(function (n) { return n.nodeType === 3; })
      .map(function (n) { return n.textContent.trim(); }).join(' ').trim();
    if (!texto) return;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    const q = e.getBoundingClientRect();
    if (q.width < 2 || q.height < 2) return;
    const fg = parse(cs.color);
    if (!fg) return;
    const bg = fundoDe(e);
    if (bg.imagem) { alvos.push({ txt: texto.slice(0, 26), contraste: null, exige: 4.5,
                                  motivo: 'fundo imagem' }); return; }
    const L1 = lum(fg.r, fg.g, fg.b), L2 = lum(bg.r, bg.g, bg.b);
    const razao = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize) || 16;
    const negrito = (parseInt(cs.fontWeight, 10) || 400) >= 700;
    const grande = px >= 24 || (negrito && px >= 18.66);
    alvos.push({ txt: texto.slice(0, 26), contraste: +razao.toFixed(2),
                 exige: grande ? 3.0 : 4.5, px: +px.toFixed(1),
                 cor: cs.color, fundo: 'rgb(' + [bg.r, bg.g, bg.b].join(',') + ')',
                 presumido: !!bg.presumido });
  });
  alvos.sort(function (a, b) {
    const ra = a.contraste === null ? 99 : a.contraste / a.exige;
    const rb = b.contraste === null ? 99 : b.contraste / b.exige;
    return ra - rb;
  });
  return {
    n: alvos.length,
    falhas: alvos.filter(function (a) { return a.contraste !== null && a.contraste < a.exige; }),
    naoMedidos: alvos.filter(function (a) { return a.contraste === null; }).length,
    presumidos: alvos.filter(function (a) { return a.presumido; }).length,
    pior: alvos.slice(0, 3)
  };
}
"""

SOBREPOSICAO = """
(seletor) => {
  const raiz = document.querySelector(seletor);
  if (!raiz) return null;
  const alvos = Array.from(raiz.querySelectorAll('button')).map(function (b) {
    const q = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return { nome: (b.textContent || b.id || '').trim().slice(0, 20) || b.id,
             x: q.left, y: q.top, w: q.width, h: q.height,
             visivel: cs.display !== 'none' && cs.visibility !== 'hidden' && q.width > 1 };
  }).filter(function (a) { return a.visivel; });
  const pares = [];
  for (let i = 0; i < alvos.length; i++) {
    for (let j = i + 1; j < alvos.length; j++) {
      const a = alvos[i], b = alvos[j];
      const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      if (ix * iy > 4) pares.push([a.nome, b.nome, +(ix * iy).toFixed(0)]);
    }
  }
  return { alvos: alvos.length, pares: pares };
}
"""

ESTADOS_BOTAO = """
() => {
  const pega = (e) => {
    const cs = getComputedStyle(e);
    return [cs.backgroundColor, cs.color, cs.outlineStyle + cs.outlineWidth,
            cs.boxShadow, cs.transform, cs.borderColor, cs.opacity].join('|');
  };
  return { pega: pega };
}
"""


def ctx(nav, celular, save=None, offline=False):
    vp = {"width": 390, "height": 844} if celular else {"width": 1440, "height": 900}
    c = nav.new_context(viewport=vp, has_touch=celular, is_mobile=celular)
    pg = c.new_page()
    pg.add_init_script("localStorage.setItem('%s', JSON.stringify({som:false,qualidade:'baixo'}));" % CFG)
    if save:
        pg.add_init_script("localStorage.setItem('arrancada.save.v2', JSON.stringify(%s));" % save)
    erros = []
    pg.on("pageerror", lambda e: erros.append("pageerror: " + str(e)))
    pg.on("console", lambda m: erros.append("console: " + m.text) if m.type == "error" else None)
    pg.goto(BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    return pg, erros, c


def clica_ponto(pg, seletor, indice=None, celular=False, espera_ms=500, duplo=False):
    loc = pg.locator(seletor)
    if indice is not None:
        loc = loc.nth(indice)
    loc.evaluate("(e) => e.scrollIntoView({block:'center', inline:'center'})")
    time.sleep(0.3)
    cx, cy = loc.evaluate("(e) => { const q = e.getBoundingClientRect();"
                          "return [q.left + q.width/2, q.top + q.height/2]; }")
    vp = pg.viewport_size
    cx, cy = max(1.0, min(cx, vp["width"] - 1.0)), max(1.0, min(cy, vp["height"] - 1.0))
    if celular:
        pg.touchscreen.tap(cx, cy)
    else:
        pg.mouse.click(cx, cy)
    time.sleep(espera_ms / 1000.0)
    return cx, cy


def mede_tela(pg, nome, sel, celular):
    med = pg.evaluate(MEDIDOR, sel)
    ep = "celular" if celular else "desktop"
    ok = med["visivel"] and med["dentro"] and not med["docRola"]
    det = "rect %s em %dx%d" % (med["rect"], med["W"], med["H"]) if med["rect"] else "sem rect"
    if not med["visivel"]:
        det = "NAO APARECE"
    elif not med["dentro"]:
        det += " — FORA DA VIEWPORT"
    if med["docRola"]:
        det += " — pagina rola de lado"
    if med["cortados"]:
        ok = False
        det += " — texto cortado: %s" % ", ".join(
            "%s(%d>%d)" % (c["el"], c["tem"], c["cabe"]) for c in med["cortados"])
    rolag = [r for r in (med.get("rolagem") or []) if r.get("corta")]
    if rolag:
        ok = False
        det += " — texto/conteudo cortado: %s" % ", ".join(
            "%s %spx/%spx" % (r["el"], r["tem"], r["cabe"]) for r in rolag[:3])
    linha("%s %s" % (nome, ep), ok, det)

    sob = pg.evaluate(SOBREPOSICAO, sel)
    if sob and sob["pares"]:
        linha("%s %s alvos sem sobreposicao" % (nome, ep), False,
              "%d par(es): %s" % (len(sob["pares"]), sob["pares"][:3]))
    elif sob:
        print("      sobreposicao: 0 pares em %d alvos" % sob["alvos"], flush=True)

    ct = pg.evaluate(CONTRASTE, sel)
    if ct:
        def fmt_alvo(a):
            if a["contraste"] is None:
                return "%s fundo-imagem" % a["txt"]
            return "%s %.2f:1 (exige %.1f)" % (a["txt"], a["contraste"], a["exige"])
        ok_ct = not ct["falhas"]
        det_ct = "%d trechos medidos; falhas=%d; fundo-imagem=%d; pior=%s" % (
            ct["n"], len(ct["falhas"]), ct["naoMedidos"],
            ", ".join(fmt_alvo(a) for a in ct["pior"]))
        linha("%s %s contraste >= 4,5:1" % (nome, ep), ok_ct, det_ct)
        for a in ct["falhas"][:4]:
            print("      ! contraste %.2f:1 (exige %.1f) em '%s' | cor %s sobre %s%s" % (
                a["contraste"], a["exige"], a["txt"], a["cor"], a["fundo"],
                " (fundo presumido)" if a["presumido"] else ""), flush=True)

    acoes = [b for b in med["botoes"] if b.get("acao")]
    alvo = 44 if celular else 32
    pequenos = [b for b in acoes if b["w"] < alvo or b["h"] < alvo]
    linha("%s %s alvo de toque >= %dpx" % (nome, ep, alvo), not pequenos,
          ("todos os %d botoes de acao passam" % len(acoes)) if not pequenos else
          "; ".join("%s %gx%g" % (b["txt"], b["w"], b["h"]) for b in pequenos[:4]))
    return med


def estados_botoes(pg, sel, celular, prefixo):
    """hover / foco / ativo / foco visivel por teclado, botao a botao.

    Sem tocar/clicar de verdade: hover e' mouse.move, ativo e' mousedown lido antes
    de sair com o mouse (o clique nao completa), foco e' element.focus() e o foco
    visivel de teclado e' medido com Tab. Assim medir estilo nao dispara acao.
    """
    n = pg.evaluate("(s) => document.querySelectorAll(s + ' button').length", sel)
    res = {"n": n, "hover": 0, "foco": 0, "ativo": 0, "teclado": 0, "invisivel": []}
    for i in range(n):
        loc = pg.locator(sel + " button").nth(i)
        try:
            info = loc.evaluate("""(e) => { const cs = getComputedStyle(e);
                const q = e.getBoundingClientRect();
                if (cs.display === 'none' || cs.visibility === 'hidden' || q.width < 1) return null;
                return { nome: (e.textContent || e.id || '').trim().slice(0, 18) || e.id,
                         w: q.width, h: q.height }; }""")
            if not info:
                continue
            loc.evaluate("(e) => e.scrollIntoView({block:'center'})")
            time.sleep(0.2)
            base = loc.evaluate("""(e) => { const cs = getComputedStyle(e);
                return [cs.backgroundColor, cs.color, cs.transform, cs.boxShadow,
                        cs.borderColor, cs.opacity].join('|'); }""")
            cx, cy = loc.evaluate("(e) => { const q = e.getBoundingClientRect();"
                                  "return [q.left + q.width/2, q.top + q.height/2]; }")
            vp = pg.viewport_size
            dentro = 1 < cy < vp["height"] - 1 and 1 < cx < vp["width"] - 1
            if dentro:
                # HOVER
                pg.mouse.move(cx, cy)
                time.sleep(0.12)
                if loc.evaluate("""(e) => { const cs = getComputedStyle(e);
                        return [cs.backgroundColor, cs.color, cs.transform, cs.boxShadow,
                                cs.borderColor, cs.opacity].join('|'); }""") != base:
                    res["hover"] += 1
                # ATIVO (mousedown lido, sai antes do mouseup: clique nao dispara)
                pg.mouse.down()
                time.sleep(0.1)
                if loc.evaluate("""(e) => { const cs = getComputedStyle(e);
                        return [cs.backgroundColor, cs.color, cs.transform, cs.boxShadow,
                                cs.opacity].join('|'); }""") != base:
                    res["ativo"] += 1
                pg.mouse.move(3, 3)
                time.sleep(0.05)
                pg.mouse.up()
            # FOCO programatico
            loc.evaluate("(e) => e.focus()")
            time.sleep(0.08)
            foco = loc.evaluate("""(e) => { const cs = getComputedStyle(e);
                return { visivel: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
                                   (cs.boxShadow && cs.boxShadow !== 'none'),
                         outline: cs.outlineStyle + ' ' + cs.outlineWidth }; }""")
            if foco["visivel"]:
                res["foco"] += 1
            else:
                res["invisivel"].append(info["nome"])
            # FOCO VISIVEL POR TECLADO: Tab a partir do body ate cair neste botao
            loc.evaluate("(e) => e.blur()")
            pg.evaluate("() => { if (document.activeElement) document.activeElement.blur(); }")
            alvo = None
            for _ in range(40):
                pg.keyboard.press("Tab")
                alvo = pg.evaluate("""() => { const a = document.activeElement;
                    if (!a) return null;
                    const cs = getComputedStyle(a);
                    return { nome: (a.textContent || a.id || '').trim().slice(0, 18) || a.id,
                             visivel: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) ||
                                      (cs.boxShadow && cs.boxShadow !== 'none'),
                             fv: a.matches(':focus-visible') }; }""")
                if alvo and alvo["nome"] == info["nome"]:
                    break
            if alvo and alvo["nome"] == info["nome"] and alvo["visivel"]:
                res["teclado"] += 1
            elif alvo and alvo["nome"] == info["nome"]:
                res["invisivel"].append(info["nome"] + " (teclado sem marca)")
        except Exception as e:
            res["invisivel"].append("%s? (%s)" % (i, type(e).__name__))
    return res


def roda_telas(pg, celular):
    ep = "celular" if celular else "desktop"
    pg.evaluate("() => window.HUD.menu.abre()")
    time.sleep(0.4)
    mede_tela(pg, "MENU", "#menu", celular)
    est = estados_botoes(pg, "#menu", celular, "MENU")
    print("      MENU: %d botoes · hover %d · foco %d · ativo %d" % (
        est["n"], est["hover"], est["foco"], est["ativo"]), flush=True)

    clica_ponto(pg, "#bt-entrar", None, celular)
    espera(pg, "() => !window.HUD.menu.aberto()", 15000, "garagem")
    mede_tela(pg, "GARAGEM", "#garagem", celular)
    est = estados_botoes(pg, "#garagem", celular, "GARAGEM")
    ok_est = est["foco"] >= est["n"] * 0.5 and (celular or est["hover"] >= est["n"] * 0.5)
    linha("GARAGEM %s botoes com hover/foco/ativo" % ep, ok_est,
          "%d botoes: hover %d, foco visivel %d, ativo %d%s" % (
              est["n"], est["hover"], est["foco"], est["ativo"],
              ("; sem foco: " + ", ".join(est["invisivel"][:4])) if est["invisivel"] else ""))

    pg.evaluate("""() => window.HUD.resultado({distancia: 402, et: 13.874, etRival: 14.121,
        dif: -0.247, venceu: true, trap: 187.4, reacao: 0.312})""")
    time.sleep(0.5)
    mede_tela(pg, "RESULTADO", "#res", celular)
    est = estados_botoes(pg, "#res", celular, "RESULTADO")
    print("      RESULTADO: %d botoes · hover %d · foco %d · ativo %d" % (
        est["n"], est["hover"], est["foco"], est["ativo"]), flush=True)
    pg.evaluate("() => window.HUD.resultado(null)")

    # corrida: entra pelo card do carro unico
    idx = pg.evaluate("""() => { const cs = Array.from(document.querySelectorAll('#garagem .gar-card'));
        return cs.findIndex(function (c) { return /22B/.test(c.textContent); }); }""")
    clica_ponto(pg, "#garagem .gar-card", idx if idx >= 0 else 0, celular, 800)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000, "verde")
    mede_tela(pg, "CORRIDA", "#hud", celular)
    est = estados_botoes(pg, "#hud", celular, "CORRIDA")
    print("      CORRIDA: %d botoes · hover %d · foco %d · ativo %d" % (
        est["n"], est["hover"], est["foco"], est["ativo"]), flush=True)

    pg.evaluate("() => window.HUD.pausa.abre('jogo')")
    time.sleep(0.5)
    mede_tela(pg, "PAUSA", "#pausa", celular)
    est = estados_botoes(pg, "#pausa", celular, "PAUSA")
    ok_est = est["foco"] >= est["n"] * 0.5 and (celular or est["hover"] >= est["n"] * 0.5)
    linha("PAUSA %s botoes com hover/foco/ativo" % ep, ok_est,
          "%d botoes: hover %d, foco visivel %d, ativo %d%s" % (
              est["n"], est["hover"], est["foco"], est["ativo"],
              ("; sem foco: " + ", ".join(est["invisivel"][:4])) if est["invisivel"] else ""))
    total = pg.evaluate("() => document.querySelectorAll('button').length")
    return total


def carregamento(nav, celular):
    """Cada .glb 1x em 2 corridas + peso e tempo da primeira dobra."""
    ep = "celular" if celular else "desktop"
    glbs, t0 = [], time.time()
    c = nav.new_context(viewport={"width": 390, "height": 844} if celular else
                        {"width": 1440, "height": 900}, has_touch=celular, is_mobile=celular)
    pg = c.new_page()
    pg.add_init_script("localStorage.setItem('%s', JSON.stringify({som:false,qualidade:'baixo'}));" % CFG)
    pg.on("request", lambda r: glbs.append([r.url.split("/")[-1], time.time() - t0])
          if r.url.split("?")[0].endswith((".glb", ".gltf")) else None)
    pg.goto(BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    t_menu = pg.evaluate("""() => { const m = document.getElementById('menu');
        return m && m.classList.contains('on') ? performance.now() : -1; }""")
    perf = pg.evaluate("""() => {
        const rs = performance.getEntriesByType('resource');
        let bytes = 0, n = 0, maior = { nome: '', kb: 0 };
        rs.forEach(function (r) {
          const b = r.transferSize || r.encodedBodySize || 0;
          bytes += b; n++;
          if (b > maior.kb * 1024) maior = { nome: r.name.split('/').pop().split('?')[0], kb: +(b / 1024).toFixed(0) };
        });
        const nav = performance.getEntriesByType('navigation')[0] || {};
        return { recursos: n, kb: +(bytes / 1024).toFixed(0), maior: maior,
                 load: +(nav.loadEventEnd || 0).toFixed(0),
                 domInterativo: +(nav.domInteractive || 0).toFixed(0),
                 primeiroByte: +(nav.responseStart || 0).toFixed(0) };
    }""")
    print("      CARREGAMENTO %s: menu visivel a %s ms · DOM interativo %s ms · load %s ms" % (
        ep, round(t_menu), perf["domInterativo"], perf["load"]), flush=True)
    print("      CARREGAMENTO %s: %d recursos, %s KB transferidos, maior=%s (%s KB)" % (
        ep, perf["recursos"], perf["kb"], perf["maior"]["nome"], perf["maior"]["kb"]), flush=True)

    # 2 corridas com o mesmo carro (o unico jogavel)
    for _ in range(2):
        pg.evaluate("""() => { const cs = Array.from(document.querySelectorAll('#garagem .gar-card'));
            const i = cs.findIndex(function (c) { return /22B/.test(c.textContent); });
            if (window.HUD.menu.aberto()) window.HUD.menu.fecha();
            cs[Math.max(0, i)].click(); }""")
        try:
            espera(pg, "() => ['largada','corrida'].includes(window.__jogo.estado().estado)",
                   60000, "largada")
        except Exception:
            pass
        time.sleep(3.5)
        pg.evaluate("() => window.HUD.pausa.abre('jogo')")
        time.sleep(0.3)
        pg.evaluate("() => document.getElementById('pausa-gar').click()")
        time.sleep(0.8)

    from collections import Counter
    cont = Counter(n for n, _ in glbs)
    linha("CARREGAMENTO %s cada modelo baixa 1x" % ep,
          bool(cont) and all(v == 1 for v in cont.values()),
          "baixados: %s" % dict(cont))
    c.close()
    return cont


def estados():
    """3) carregando / erro / sem audio / offline — existe ou nao existe, com prova."""
    def grep(padrao, arquivos=("jogo.js", "hud.js", "index.html", "diag.js", "som.js")):
        achados = []
        for nome in arquivos:
            caminho = os.path.join("/root/arrancada", nome)
            if not os.path.exists(caminho):
                continue
            with open(caminho, encoding="utf-8", errors="ignore") as f:
                for n, t in enumerate(f, 1):
                    if __import__("re").search(padrao, t):
                        achados.append("%s:%d" % (nome, n))
        return achados

    for nome, padrao in [
        ("ESTADO carregando (tela)", r"id=\"carregando\"|carregando"),
        ("ESTADO erro (tela/motivo)", r"ultimoErro|ARQ_DIAG|falhou\("),
        ("ESTADO sem audio (aviso na tela)", r"sem audio|sem áudio|audio.*falh|AudioContext.*catch|audioOff|mudo"),
        ("ESTADO offline", r"navigator\.onLine|offline|onLine"),
    ]:
        ach = grep(padrao)
        linha(nome, bool(ach), ("EXISTE — %d: %s" % (len(ach), ach[:3])) if ach
              else "NAO EXISTE — 0 ocorrencias em jogo.js/hud.js/index.html/diag.js/som.js")


def main():
    print("== 3) ESTADOS ==", flush=True)
    estados()
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            for celular in (False, True):
                pg, erros, c = ctx(nav, celular)
                try:
                    n = roda_telas(pg, celular)
                    linha("TOTAL de botoes na pagina (%s)" % ("celular" if celular else "desktop"),
                          True, "%d botoes" % n)
                    if erros:
                        linha("SEM erro de JS nas telas (%s)" % ("celular" if celular else "desktop"),
                              False, "; ".join(erros[:3]))
                    else:
                        linha("SEM erro de JS nas telas (%s)" % ("celular" if celular else "desktop"),
                              True, "0 pageerror/console.error")
                except Exception as e:
                    linha("ROTEIRO %s abortou" % ("celular" if celular else "desktop"), False,
                          "%s: %s" % (type(e).__name__, e))
                finally:
                    c.close()
            for celular in (False, True):
                carregamento(nav, celular)
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
