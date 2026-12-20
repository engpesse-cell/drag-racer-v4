#!/usr/bin/env python3
"""QA do HUD na tela do celular (390x844) — encaixe e alcance do dedo, medidos no DOM.

Portoes:
  H1 nada do HUD sai da tela      — nenhum elemento visivel com rect fora de 0..largura/altura
  H2 alvo de dedo >= 36 px        — botoes do HUD e da pausa (o dono joga no celular)
  H3 leituras nao se sobrepoem    — pares de blocos de texto do HUD com area comum > 4 px
  H4 HUD nao cobre o botao de pausa — quem esta no ponto central do botao e' o botao

Roda na mesma bancada dos outros testes (renderer neutralizado): o que se mede aqui e'
layout, nao desenho 3D.

Uso: python3 teste_hud.py
"""

import sys

from playwright.sync_api import sync_playwright

from qa_base import abre, carro_do_dono, espera, lanca, linha, resumo

MEDIDAS = """() => {
  const W = innerWidth, H = innerHeight;
  const raiz = document.getElementById('hud');
  const fora = [], blocos = [], botoes = [];
  const visivel = (e) => {
    const s = getComputedStyle(e);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  raiz.querySelectorAll('*').forEach((e) => {
    if (!visivel(e)) return;
    const r = e.getBoundingClientRect();
    const nome = e.tagName.toLowerCase() + (e.className && typeof e.className === 'string'
      ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + (e.id ? '#' + e.id : '');
    if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) {
      fora.push({ el: nome, l: +r.left.toFixed(1), t: +r.top.toFixed(1),
                  r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
    }
    const texto = (e.textContent || '').trim();
    if (texto && e.children.length === 0) {
      blocos.push({ el: nome, txt: texto.slice(0, 14), l: r.left, t: r.top, r: r.right, b: r.bottom });
    }
  });
  document.querySelectorAll('#hud button, #pausa button, #cfg-qual button').forEach((b) => {
    if (!visivel(b)) return;
    const r = b.getBoundingClientRect();
    botoes.push({ el: (b.id || b.className || b.tagName), w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
  });
  const pb = document.querySelector('.hud-pausa');
  let pausaOk = null;
  if (pb) {
    const r = pb.getBoundingClientRect();
    const alvo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    pausaOk = !!alvo && (alvo === pb || pb.contains(alvo));
  }
  return { W, H, fora, blocos, botoes, pausaOk };
}"""


def sobrepostos(blocos):
    """Pares de textos com area comum > 4 px² (encostar e' normal; cobrir, nao)."""
    pares = []
    for i in range(len(blocos)):
        for j in range(i + 1, len(blocos)):
            a, b = blocos[i], blocos[j]
            dx = min(a["r"], b["r"]) - max(a["l"], b["l"])
            dy = min(a["b"], b["b"]) - max(a["t"], b["t"])
            if dx > 0 and dy > 0 and dx * dy > 4:
                pares.append("%s x %s (%.0fpx2)" % (a["txt"], b["txt"], dx * dy))
    return pares


def main():
    with sync_playwright() as pw:
        nav = lanca(pw)
        ctx = nav.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        pg = ctx.new_page()
        pg.add_init_script(
            "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
        pg.goto(__import__("qa_base").BASE, wait_until="load", timeout=90000)
        espera(pg, """() => !!(window.__jogo && document.getElementById('garagem').classList.contains('on'))""",
               90000, "boot")
        carro = carro_do_dono(pg)
        pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
        espera(pg, "() => document.getElementById('hud').classList.contains('on')", 40000, "HUD on")
        espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 40000, "verde")

        m = pg.evaluate(MEDIDAS)
        linha("H1 nada do HUD sai da tela (%dx%d)" % (m["W"], m["H"]),
              not m["fora"],
              "fora: " + "; ".join("%s [%s,%s %sx%s]" % (f["el"], f["l"], f["t"], f["w"], f["h"])
                                   for f in m["fora"][:6]) if m["fora"] else "tudo dentro")

        pequenos = [b for b in m["botoes"] if b["w"] < 36 or b["h"] < 36]
        linha("H2 alvo de dedo >= 36 px", not pequenos,
              "pequenos: %s" % pequenos if pequenos else
              "%d botoes, menor %s" % (len(m["botoes"]),
                                       min(m["botoes"], key=lambda b: b["w"] * b["h"]) if m["botoes"] else "-"))

        pares = sobrepostos(m["blocos"])
        linha("H3 leituras do HUD nao se sobrepoem", not pares,
              "; ".join(pares[:5]) if pares else "%d blocos de texto, nenhum coberto" % len(m["blocos"]))

        linha("H4 botao de pausa recebe o toque", m["pausaOk"] is True, "pausa=%s" % (m["pausaOk"],))

        # pausa aberta: os botoes do cartao tambem tem de caber e serem tocaveis
        pg.keyboard.press("Escape")
        espera(pg, "() => document.getElementById('pausa').classList.contains('on')", 15000, "pausa")
        m2 = pg.evaluate("""() => {
            const W = innerWidth, H = innerHeight, fora = [], botoes = [];
            document.querySelectorAll('#pausa *').forEach((e) => {
              const s = getComputedStyle(e);
              if (s.display === 'none' || s.visibility === 'hidden') return;
              const r = e.getBoundingClientRect();
              if (r.width < 1 || r.height < 1) return;
              const nome = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '');
              if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5)
                fora.push({ el: nome, l: +r.left.toFixed(1), t: +r.top.toFixed(1),
                            r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) });
              if (e.tagName === 'BUTTON') botoes.push({ el: e.id || e.className, w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
            });
            return { fora, botoes };
        }""")
        linha("H5 cartao de pausa cabe na tela do celular", not m2["fora"],
              "fora: %s" % m2["fora"][:4] if m2["fora"] else "tudo dentro")
        pequenos2 = [b for b in m2["botoes"] if b["w"] < 36 or b["h"] < 36]
        linha("H6 botoes da pausa tem alvo de dedo", not pequenos2, "%s" % (pequenos2 or m2["botoes"]))

        ctx.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
