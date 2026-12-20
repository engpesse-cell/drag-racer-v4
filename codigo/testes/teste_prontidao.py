#!/usr/bin/env python3
"""PORTÃO DE PRONTIDÃO — "dá para jogar com um amigo?" — medição, sem conserto.

Duas metades:

A) INVENTÁRIO do que a pergunta exige (prova de grep, arquivo:linha). Nada de
   "não encontrei": cada capacidade é "EXISTE em <arquivo:linha>" ou
   "NÃO EXISTE (0 ocorrências em <arquivos>)".

B) TELAS medidas em 2 viewports — desktop 1440x900 e celular 390x844. Para cada
   tela (menu, garagem, corrida, resultado, pausa):
     - aparece? (display/área)
     - cabe na viewport? (rect dentro de 0..W x 0..H)
     - a página rola de lado? (scrollWidth > clientWidth = a "tarja"/rolagem)
     - os botões cabem e são tocáveis? (>=44 px no celular nas telas de decisão)
     - texto cortado (overflow:hidden com scrollHeight > clientHeight)
   Na corrida registra também hud-topo/hud-base (posição não pode mudar).

Uso:
    python3 teste_prontidao.py
    python3 teste_prontidao.py --so-telas
"""

import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import abre, carro_do_dono, espera, lanca, linha, resumo  # noqa: E402

RAIZ = "/root/arrancada"

# arquivos do jogo atual (o acervo é medido à parte, como referência)
ARQ_JOGO = ["jogo.js", "hud.js", "index.html", "exposicao.js", "fisica.js", "pista.js"]
ARQ_ACERVO = ["acervo/jogo-ao-vivo/app.js"]

# ---------------------------------------------------------------- A) INVENTÁRIO
CAPACIDADES = [
    ("C1 lobby/sala", r"\blobby\b|\bsala\b|room\s*[:=]|\broom\b"),
    ("C2 presenca (quem esta online)", r"presen[cç]a|online\s*[:=]|type:\s*'online'|lista(on|Online)"),
    ("C3 convite para o amigo", r"convite|invite|intima|convidar"),
    ("C4 entrada por link", r"location\.(search|hash)|URLSearchParams|searchParams|\?sala|\?room"),
    ("C5 sincronia de largada", r"startAt|serverTime|race_start|clockOffset|skew"),
    ("C6 transporte online", r"WebSocket|BroadcastChannel|EventSource|RTCPeerConnection"),
]


def _ocorrencias(arquivos, regex):
    achados = []
    for nome in arquivos:
        caminho = os.path.join(RAIZ, nome)
        if not os.path.exists(caminho):
            continue
        with open(caminho, encoding="utf-8", errors="ignore") as f:
            for n, texto in enumerate(f, 1):
                if re.search(regex, texto, re.I):
                    achados.append("%s:%d" % (nome, n))
    return achados


def inventario():
    print("== A) INVENTARIO (jogo atual: %s) ==" % ", ".join(ARQ_JOGO), flush=True)
    faltam = []
    for nome, regex in CAPACIDADES:
        achados = _ocorrencias(ARQ_JOGO, regex)
        if achados:
            linha(nome, True, "EXISTE — %d ocorrencia(s): %s" % (len(achados), achados[:4]))
        else:
            faltam.append(nome)
            linha(nome, False, "NAO EXISTE — 0 ocorrencias em %s" % ", ".join(ARQ_JOGO))

    print("\n== A2) REFERENCIA NO ACERVO (jogo anterior do dono) ==", flush=True)
    for nome, regex in CAPACIDADES:
        achados = _ocorrencias(ARQ_ACERVO, regex)
        print("  %-32s %s" % (nome, ("%d ocorrencia(s) — %s" % (len(achados), achados[:3]))
                              if achados else "ausente"), flush=True)
    return faltam


# ------------------------------------------------------------------- B) TELAS
MEDIDOR = """
(seletor) => {
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
  const raiz = document.querySelector(seletor);
  const r = raiz ? raiz.getBoundingClientRect() : null;
  const visivel = !!raiz && getComputedStyle(raiz).display !== 'none' &&
                  r.width > 1 && r.height > 1;
  const dentro = !!r && r.left >= -1 && r.top >= -1 &&
                 r.right <= W + 1 && r.bottom <= H + 1;
  const docRola = document.documentElement.scrollWidth >
                  document.documentElement.clientWidth + 1;

  const botoes = [];
  if (visivel) {
    raiz.querySelectorAll('button').forEach(function (b) {
      const q = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      if (q.width < 1 || q.height < 1) return;
      botoes.push({
        txt: (b.textContent || b.id || '').trim().slice(0, 18),
        cls: (b.className || '').toString().slice(0, 24),
        acao: /(^|\\s)bt(\\s|$)/.test((b.className || '').toString()),
        w: +q.width.toFixed(1), h: +q.height.toFixed(1),
        dentro: q.left >= -1 && q.top >= -1 && q.right <= W + 1 && q.bottom <= H + 1
      });
    });
  }

  const cortados = [];
  const rolagem = [];
  if (visivel) {
    raiz.querySelectorAll('*').forEach(function (e) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const oy = cs.overflowY;
      if ((oy === 'hidden' || oy === 'clip') && e.scrollHeight > e.clientHeight + 2 &&
          e.clientHeight > 0) {
        cortados.push({ el: (e.id || e.className || e.tagName).toString().trim().slice(0, 22),
                        tem: e.scrollHeight, cabe: e.clientHeight });
      }
      if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0) {
        rolagem.push({ el: (e.id || e.className || e.tagName).toString().trim().slice(0, 22),
                       tem: e.scrollWidth, cabe: e.clientWidth,
                       rolavel: cs.overflowX === 'auto' || cs.overflowX === 'scroll',
                       corta: cs.overflowX === 'hidden' || cs.overflowX === 'clip' });
      }
      // texto que passa da BORDA DA TELA (cortado pelo viewport, nao pelo CSS)
      const t = (e.textContent || '').trim();
      if (t && e.children.length === 0) {
        const q = e.getBoundingClientRect();
        if (q.width > 1 && (q.right > W + 1 || q.left < -1)) {
          rolagem.push({ el: 'FORA DA TELA: ' + (e.id || e.className || e.tagName).toString().trim().slice(0, 18),
                         tem: Math.round(q.right), cabe: W, rolavel: false, corta: true });
        }
      }
    });
  }
  return {visivel: visivel, dentro: dentro, docRola: docRola, W: W, H: H,
          rect: r ? {x: +r.left.toFixed(1), y: +r.top.toFixed(1),
                     w: +r.width.toFixed(1), h: +r.height.toFixed(1)} : null,
          botoes: botoes, cortados: cortados.slice(0, 4), rolagem: rolagem.slice(0, 5)};
}
"""

HUD_BOX = """
() => {
  const pega = (sel) => {
    const e = document.querySelector(sel);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return {y: +r.top.toFixed(1), alt: +r.height.toFixed(1)};
  };
  return {topo: pega('.hud-topo'), base: pega('.hud-base')};
}
"""


def mede(pg, seletor):
    return pg.evaluate(MEDIDOR, seletor)


def tela(nome, seletor, med, celular, alvo_min=44):
    """Uma linha por tela x viewport + uma linha de detalhe por botao fora/pequeno."""
    ok = med["visivel"] and med["dentro"] and not med["docRola"]
    detalhe = "rect %s em %dx%d" % (med["rect"], med["W"], med["H"]) if med["rect"] else "sem rect"

    if not med["visivel"]:
        detalhe = "NAO APARECE (display none ou area zero)"
    elif not med["dentro"]:
        detalhe += " — FORA DA VIEWPORT"
    if med["docRola"]:
        detalhe += " — pagina rola de lado"

    # botao de ACAO (classe 'bt') e' o caminho do jogador; pill/seg e' secundario.
    # desktop: mouse, exige 32 px. celular: dedo, exige 44 px (alvo_min).
    acoes = [b for b in med["botoes"] if b.get("acao")]
    limit = alvo_min if celular else min(alvo_min, 32)
    pequenos = [b for b in acoes if b["w"] < limit or b["h"] < limit]
    secund = [b for b in med["botoes"] if not b.get("acao") and
              (b["w"] < 44 or b["h"] < 44)]
    fora = [b for b in med["botoes"] if not b["dentro"]]
    if pequenos:
        ok = False
        detalhe += " — %d botao(oes) de acao < %dpx" % (len(pequenos), limit)
    if fora:
        ok = False
        detalhe += " — %d botao(oes) FORA da viewport" % len(fora)
    if med["cortados"]:
        ok = False
        detalhe += " — texto cortado: %s" % ", ".join(
            "%s(%d>%d)" % (c["el"], c["tem"], c["cabe"]) for c in med["cortados"])

    detalhe += " · %d botao(oes)" % len(med["botoes"])
    linha("%s %s" % (nome, "celular" if celular else "desktop"), ok, detalhe)

    for b in (pequenos + fora):
        print("      ! %-18s cls=%-14s %gx%g%s" % (
            b["txt"], b.get("cls") or "-", b["w"], b["h"],
            "" if b["dentro"] else "  FORA"), flush=True)
    if secund:
        print("      (secundario <44px: %s)" % ", ".join(
            "%s %gx%g" % (b["txt"], b["w"], b["h"]) for b in secund[:6]), flush=True)

    # rolagem horizontal dentro de um painel (so' onde o problema costuma morar)
    rolag = med.get("rolagem") or []
    for r in rolag:
        print("      ~ rolagem horizontal em %s: conteudo %spx / caixa %spx (%s)" % (
            r["el"], r["tem"], r["cabe"], "rolavel" if r["rolavel"] else "NAO rolavel"),
            flush=True)
    return ok


def telas(nav):
    for celular in (False, True):
        vp = {"width": 390, "height": 844} if celular else {"width": 1440, "height": 900}
        ctx = nav.new_context(viewport=vp)
        pg = ctx.new_page()
        pg.add_init_script(
            "localStorage.setItem('arrancada.cfg.v1', JSON.stringify("
            "{som:false,qualidade:'baixo'}));")
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.goto(os.environ.get("ARRANCADA_QA_BASE",
                               "http://127.0.0.1:8932/_qa_jogo/index_lab.html"),
                wait_until="load", timeout=90000)
        espera(pg, "() => !!(window.__jogo && window.HUD)", 90000, "boot")
        ep = "celular" if celular else "desktop"
        try:
            # 1) MENU (abre no boot)
            pg.evaluate("() => window.HUD.menu.abre()")
            espera(pg, "() => window.HUD.menu.aberto()", 10000, "menu")
            tela("MENU", "#menu", mede(pg, "#menu"), celular)

            # 2) GARAGEM
            pg.evaluate("() => window.HUD.menu.fecha()")
            espera(pg, "() => !window.HUD.menu.aberto()", 10000, "garagem")
            tela("GARAGEM", "#garagem", mede(pg, "#garagem"), celular)

            # 3) RESULTADO (forcado com dado real de uma corrida)
            pg.evaluate("""() => window.HUD.resultado({
                distancia: 402, et: 13.874, etRival: 14.121, dif: -0.247,
                venceu: true, trap: 187.4, reacao: 0.312 })""")
            espera(pg, "() => document.getElementById('res').classList.contains('on')",
                   10000, "resultado")
            tela("RESULTADO", "#res", mede(pg, "#res"), celular)
            pg.evaluate("() => window.HUD.resultado(null)")

            # 4) CORRIDA (largada -> corrida), e o HUD medido ali
            carro = carro_do_dono(pg)
            pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
            espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 60000, "verde")
            hud = mede(pg, "#hud")
            tela("CORRIDA (HUD)", "#hud", hud, celular, alvo_min=32)
            caixas = pg.evaluate(HUD_BOX)
            print("      hud-topo y=%s alt=%s · hud-base y=%s alt=%s (%s, %dx%d)" % (
                caixas["topo"] and caixas["topo"]["y"], caixas["topo"] and caixas["topo"]["alt"],
                caixas["base"] and caixas["base"]["y"], caixas["base"] and caixas["base"]["alt"],
                ep, hud["W"], hud["H"]), flush=True)

            # 5) PAUSA
            pg.evaluate("() => window.HUD.pausa.abre('jogo')")
            espera(pg, "() => window.HUD.pausa.aberta()", 10000, "pausa")
            tela("PAUSA", "#pausa", mede(pg, "#pausa"), celular)
        except Exception as e:
            linha("TELAS %s" % ep, False, "%s: %s" % (type(e).__name__, e))
        if erros:
            linha("TELAS %s sem erro de JS" % ep, False, "; ".join(erros[:3]))
        ctx.close()


def main():
    so_telas = "--so-telas" in sys.argv
    if not so_telas:
        faltam = inventario()
        print("\n  FALTAM para jogar com um amigo: %s\n" % (", ".join(faltam) or "nada"),
              flush=True)
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            telas(nav)
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
