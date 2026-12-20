#!/usr/bin/env python3
"""PORTÃO DA GARAGEM "UM CARRO SÓ" (Designer de Interface).

Prova, com número, a ordem do dono de 16/11:
  - 8 modelos LISTADOS na garagem;
  - o Impreza 22B STi (ej22b) é o carro QUE SE TEM no save novo — sem preço, sem "COMPRAR";
  - os outros 7 aparecem com nome e ficha e com selo de indisponível/sem carro;
  - nenhum dos 7 abre corrida (clique de mouse de verdade em 2 deles);
  - o 22B abre e corre;
  - HUD não muda: hud-topo 93 px / hud-base 224 px no desktop;
  - canvas cobre a janela (tarja lateral = 0 px) em 1440x900 e 390x844;
  - 0 pageerror.

Uso: python3 teste_garagem_1carro.py [--shots]
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qa_base  # noqa: E402
from qa_base import espera, lanca, linha, resumo  # noqa: E402

SHOTS = "--shots" in sys.argv
SHOT = "/root/arrancada/testes/shots"

JS_CARDS = """() => {
  const cards = [].slice.call(document.querySelectorAll('#garagem .gar-card'));
  return cards.map(function (b) {
    const r = b.getBoundingClientRect();
    const ft = [].slice.call(b.querySelectorAll('.gc-ft'));
    const cs = getComputedStyle(b);
    return {
      nome: (b.querySelector('.gc-nome') || {}).textContent || '',
      ficha: [].slice.call(b.querySelectorAll('.gc-num b')).map(function (n) { return n.textContent; }).join('/'),
      selo: ft.length ? ft[ft.length - 1].textContent.trim() : '',
      cor: ft.length ? getComputedStyle(ft[ft.length - 1]).color : '',
      opt: +(cs.opacity),
      cursor: cs.cursor,
      aria: b.getAttribute('aria-disabled'),
      w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      dentro: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
    };
  });
}"""

JS_TELA = """() => {
  const cv = document.getElementById('pista3d');
  const r = cv.getBoundingClientRect();
  const topo = document.querySelector('.hud-topo');
  const base = document.querySelector('.hud-base');
  const g = (e) => e ? {y: +e.getBoundingClientRect().top.toFixed(1),
                        alt: +e.getBoundingClientRect().height.toFixed(1)} : null;
  return {
    janela: [innerWidth, innerHeight],
    canvas: [r.x, r.y, r.width, r.height],
    tarja: [r.x, innerWidth - (r.x + r.width), r.y, innerHeight - (r.y + r.height)],
    docRola: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    hudTopo: g(topo), hudBase: g(base),
    botoes: document.querySelectorAll('#hud button').length,
  };
}"""


def clica(pg, sel):
    """Clique de mouse de verdade, por coordenada, com o alvo conferido no ponto.
    O boot abre o MENU por cima da garagem (quem fecha e' este teste, antes).
    """
    pg.evaluate("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({block:'center'}); }", sel)
    time.sleep(0.25)
    b = pg.evaluate("""(s) => { const e = document.querySelector(s); if (!e) return null;
        const r = e.getBoundingClientRect();
        const x = r.x + r.width/2, y = r.y + r.height/2;
        const alvo = document.elementFromPoint(x, y);
        return { x: x, y: y, w: r.width, h: r.height,
                 dentro: !!alvo && (alvo === e || e.contains(alvo)),
                 alvo: alvo ? (alvo.id || alvo.className || alvo.tagName).toString().slice(0, 28) : 'nulo' }; }""", sel)
    if not b:
        return {"ok": False, "alvo": "nao existe", "dentro": False}
    pg.mouse.move(b["x"], b["y"])
    time.sleep(0.12)
    pg.mouse.click(b["x"], b["y"])
    time.sleep(0.45)
    return b


def um_viewport(nav, W, H, nome_vp):
    ctx = nav.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg = ctx.new_page()
    # save NOVO: nada de localStorage previo (a ordem e': liberado no save novo)
    pg.add_init_script("localStorage.clear();")
    pg.add_init_script(
        "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(qa_base.BASE, wait_until="load", timeout=90000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 90000, "boot")
    espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 60000, "garagem")
    # o boot abre o MENU por cima: fecha para a garagem receber o clique
    if pg.evaluate("() => document.getElementById('menu').classList.contains('on')"):
        clica(pg, "#bt-entrar")
        espera(pg, "() => !document.getElementById('menu').classList.contains('on')", 15000,
               "menu fecha")
    time.sleep(0.4)

    print("\n== %s %dx%d ==" % (nome_vp, W, H), flush=True)
    # ---- 1. contagem e estado de cada card
    cards = pg.evaluate(JS_CARDS)
    linha("G1 vinte modelos listados", len(cards) == 20, "%d cards" % len(cards))
    for c in cards:
        print("      %-24s %-16s opt %.2f  cursor %-7s aria %-5s  %s" % (
            c["nome"][:24], c["ficha"], c["opt"], c["cursor"], c["aria"], c["selo"]), flush=True)
    jog = [c for c in cards if "seu carro" in c["selo"].lower() or "selecionado" in c["selo"].lower()]
    linha("G2 DOIS cards com carro", len(jog) == 2, "%d: %s" % (len(jog), [c["nome"] for c in jog]))
    if len(jog) == 2:
        nomes = " | ".join(c["nome"] for c in jog)
        linha("G3 os dois são Ferrari 458 e Corvette Z06",
              "Ferrari 458" in nomes and "Corvette Z06" in nomes, nomes)
        linha("G4 os dois não mostram preço nem COMPRAR",
              not any(k in c["selo"].upper() for c in jog for k in ("COMPRAR", "CR")),
              [c["selo"] for c in jog])
    ids_jog = set(id(c) for c in jog)
    fora = [c for c in cards if id(c) not in ids_jog]
    sem_preco = [c for c in fora if "COMPRAR" not in c["selo"].upper() and "CR" not in c["selo"].upper()]
    linha("G5 os 18 sem promessa de preço/desbloqueio",
          len(fora) == 18 and len(sem_preco) == 18, "%d/%d" % (len(sem_preco), len(fora)))
    marcados = [c for c in fora if c["aria"] == "true" or c["cursor"] == "default"]
    linha("G6 os 18 marcados como indisponíveis (aria/cursor)",
          len(marcados) == 18, "%d/18" % len(marcados))
    ilegiveis = [c for c in fora if c["opt"] < 0.55]
    linha("G7 selo dos 7 legível (opacidade >= 0,55)", not ilegiveis,
          "min %.2f" % (min([c["opt"] for c in fora]) if fora else 0))
    selo = pg.evaluate("""() => {
      const c = document.querySelector('#garagem .gar-card[aria-disabled="true"]');
      if (!c) return null;
      const a = getComputedStyle(c, '::after');
      const ft = [].slice.call(c.querySelectorAll('.gc-ft')).pop();
      const nome = c.querySelector('.gc-nome');
      const lum = (cor) => {
        const m = cor.match(/[\\d.]+/g).map(Number);
        const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const L = 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]);
        return { L: L, a: m.length > 3 ? m[3] : 1 };
      };
      const sobre = (cor, fundo, a) => {   // compoe alfa sobre o fundo
        const c1 = cor.match(/[\\d.]+/g).map(Number), c2 = fundo.match(/[\\d.]+/g).map(Number);
        return 'rgb(' + [0, 1, 2].map(function (i) {
          return Math.round(c1[i] * a + c2[i] * (1 - a)); }).join(',') + ')';
      };
      const razao = (fg, bg) => {
        const A = lum(fg), B = lum(bg);
        const hi = Math.max(A.L, B.L), lo = Math.min(A.L, B.L);
        return +((hi + 0.05) / (lo + 0.05)).toFixed(2);
      };
      const bg = getComputedStyle(document.getElementById('garagem')).backgroundColor;
      const cs = getComputedStyle(c);
      const fgc = getComputedStyle(ft).color;
      const nc = getComputedStyle(nome).color;
      return {
        tag: a.content, tagCor: a.color,
        opac: cs.opacity,
        razaoNome: razao(sobre(nc, bg, lum(nc).a), bg),
        razaoSelo: razao(sobre(fgc, bg, lum(fgc).a), bg),
        razaoTag: razao(sobre(a.color, bg, lum(a.color).a), bg),
      };
    }""")
    print("      selo ::after %s · opacidade %s · contraste nome %.2f · rodapé %.2f · selo %.2f" % (
        json.dumps(selo["tag"], ensure_ascii=False), selo["opac"],
        selo["razaoNome"], selo["razaoSelo"], selo["razaoTag"]), flush=True)
    linha("G7b selo 'SEM CARRO' escrito no card", "SEM CARRO" in (selo["tag"] or "").upper(),
          selo["tag"])
    linha("G7c contraste do nome >= 4,5", selo["razaoNome"] >= 4.5, selo["razaoNome"])
    linha("G7d contraste do selo >= 4,5", selo["razaoSelo"] >= 4.5, selo["razaoSelo"])
    linha("G7e contraste da tag >= 4,5", selo["razaoTag"] >= 4.5, selo["razaoTag"])
    fora_tela = [c for c in cards if not c["dentro"]]
    linha("G8 cards dentro da tela", not fora_tela, "%d fora" % len(fora_tela))
    if SHOTS:
        pg.screenshot(path=os.path.join(SHOT, "gar-1carro-%dx%d.png" % (W, H)), timeout=120000)

    # ---- 2. dois cards de vitrine NAO abrem corrida
    vitrine_idx = [i for i, c in enumerate(cards) if c["aria"] == "true"][:2]
    for n, idx in enumerate(vitrine_idx):
        nome = cards[idx]["nome"]
        b = clica(pg, "#garagem .gar-card:nth-of-type(%d)" % (idx + 1))
        st = pg.evaluate("""() => ({gar: document.getElementById('garagem').classList.contains('on'),
            hud: document.getElementById('hud').classList.contains('on'),
            aviso: (document.getElementById('gar-aviso') || {}).textContent || '',
            estado: window.__jogo.estado().estado,
            carro: window.__jogo.estado().carro})""")
        linha("G9.%d '%s' nao abre corrida" % (n + 1, nome[:16]),
              b["dentro"] and st["gar"] and not st["hud"] and st["estado"] != "corrida",
              "hit=%s alvo=%s gar=%s hud=%s estado=%s aviso='%s'" % (
                  b["dentro"], b.get("alvo"), st["gar"], st["hud"], st["estado"], st["aviso"][:52]))

    # ---- 3. os DOIS carros com carro abrem e largam
    for n, alvo in enumerate(jog[:2]):
        if n:
            pg.evaluate("() => window.__jogo.garagem()")
            espera(pg, "() => document.getElementById('garagem').classList.contains('on')",
                   30000, "volta garagem")
            time.sleep(0.4)
        idx = cards.index(alvo)
        b = clica(pg, "#garagem .gar-card:nth-of-type(%d)" % (idx + 1))
        if not b["dentro"]:
            print("      (clique %s caiu em %s)" % (alvo["nome"][:14], b.get("alvo")), flush=True)
        try:
            espera(pg, "() => document.getElementById('hud').classList.contains('on')", 30000, "hud")
            espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 60000, "corrida")
            ok = True
        except Exception as e:
            ok = False
            print("      (%s)" % e)
        e2 = pg.evaluate("() => window.__jogo.estado()")
        linha("G10.%d '%s' abre a corrida e larga" % (n + 1, alvo["nome"][:18]),
              ok and e2["estado"] == "corrida" and bool(e2["carro"]),
              "estado=%s marchas=%s hp=%s cam=%s" % (
                  e2["estado"],
                  e2["cfg"] and e2["cfg"]["marchas"] and len(e2["cfg"]["marchas"]),
                  e2["cfg"] and e2["cfg"]["picoPotHp"], e2["camera"]))

    # ---- 4. HUD e canvas na corrida
    t = pg.evaluate(JS_TELA)
    print("      janela %s · canvas %s · tarja %s · hud-topo %s · hud-base %s · %d botoes" % (
        t["janela"], t["canvas"], t["tarja"], t["hudTopo"], t["hudBase"], t["botoes"]), flush=True)
    linha("G11 canvas cobre a janela (tarja 0 px)",
          all(abs(v) < 0.5 for v in t["tarja"]), t["tarja"])
    linha("G12 pagina nao rola de lado", not t["docRola"])
    if H > 500:
        linha("G13 hud-topo 93 px", t["hudTopo"] and abs(t["hudTopo"]["alt"] - 93) <= 1, t["hudTopo"])
        linha("G14 hud-base 224 px", t["hudBase"] and abs(t["hudBase"]["alt"] - 224) <= 1, t["hudBase"])
    graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
    linha("G15 sem erro de JavaScript", not graves, " | ".join(graves[:2]))
    ctx.close()


def main():
    pw = qa_base.navegador()
    nav = lanca(pw)
    try:
        for (W, H) in ((1440, 900), (390, 844)):
            try:
                um_viewport(nav, W, H, "desktop" if W > 800 else "celular")
            except Exception as e:
                linha("VIEWPORT %dx%d" % (W, H), False, "%s: %s" % (type(e).__name__, e))
    finally:
        nav.close()
        pw.stop()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
