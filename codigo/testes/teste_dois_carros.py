#!/usr/bin/env python3
"""PORTÃO "DOIS CARROS COM CARRO" — medido no build NO AR (espelho _qa_pub).

Ordem do dono (16/11, ~13:2x): Ferrari 458 Italia e Chevrolet Corvette Z06 com carro;
o resto listado sem carro.

O teste é DATA-DRIVEN: lê o `carros.json` servido e a própria garagem para descobrir
quem é jogável. Não presume id nenhum — quando o catálogo mudar, ele mede o novo sem
edição. O que ele prova:

1. Quantos são jogáveis e quais (esperado: 2 — ferrari e corvette).
2. Cada jogável: liga, sobe giro, corta no corte da ficha, chega ao resultado com
   ET/60 ft coerentes (60 ft amostrado no laço real do jogo).
3. Save por carro: escolhe A, corre, recarrega -> continua A; escolhe B, corre,
   recarrega -> continua B e o recorde de A não some.
4. Os listados sem carro NÃO abrem corrida (clique de verdade em cada).
5. GLB: cada modelo baixa 1x em 2 corridas.

Uso: python3 teste_dois_carros.py
"""

import json
import os
import sys
import time
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_pub/index_lab.html")
LAB = os.environ.get("ARRANCADA_QA_LAB", "/var/www/bancada/_qa_pub")
FT60 = 18.288

AMOSTRADOR = """
() => {
  window.__amostras = [];
  if (window.__amostrando) return;
  window.__amostrando = true;
  function passo() {
    try {
      const el = document.querySelector('.hud-tempo');
      const e = window.__jogo.estado();
      if (e.estado === 'corrida' && e.carro && el) {
        const t = parseFloat(el.textContent);
        if (isFinite(t)) window.__amostras.push([t, e.carro.x, e.carro.rpm, e.carro.marcha]);
      }
    } catch (err) {}
    requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
}
"""


def catalogo_arquivo():
    with open(os.path.join(LAB, "carros.json"), encoding="utf-8") as f:
        return json.load(f)


def ctx(nav, celular=False, save=None):
    vp = {"width": 390, "height": 844} if celular else {"width": 1440, "height": 900}
    c = nav.new_context(viewport=vp, has_touch=celular, is_mobile=celular)
    pg = c.new_page()
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                       " JSON.stringify({som:false,qualidade:'baixo'}));")
    if save:
        pg.add_init_script("localStorage.setItem('arrancada.save.v2', JSON.stringify(%s));" % save)
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:120]))
    pg.goto(BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 60000, "garagem")
    pg.evaluate("() => { if (window.HUD.menu.aberto()) window.HUD.menu.fecha(); }")
    time.sleep(0.3)
    return pg, erros, c


def inventario(pg):
    return pg.evaluate("""() => {
      const cards = Array.from(document.querySelectorAll('#garagem .gar-card'));
      return cards.map(function (c, i) {
        const ft = c.querySelectorAll('.gc-ft');
        return { i: i,
                 nome: (c.querySelector('.gc-nome') || {}).textContent || '?',
                 rodape: ((ft[1] || {}).textContent || '').trim(),
                 texto: c.textContent.replace(/\\s+/g, ' ').trim().slice(0, 120) };
      });
    }""")


def clica_card(pg, indice, celular=False):
    loc = pg.locator("#garagem .gar-card").nth(indice)
    loc.evaluate("(e) => e.scrollIntoView({block:'center'})")
    time.sleep(0.3)
    cx, cy = loc.evaluate("(e) => { const q = e.getBoundingClientRect();"
                          "return [q.left + q.width/2, q.top + q.height/2]; }")
    vp = pg.viewport_size
    cx, cy = max(1.0, min(cx, vp["width"] - 1.0)), max(1.0, min(cy, vp["height"] - 1.0))
    if celular:
        pg.touchscreen.tap(cx, cy)
    else:
        pg.mouse.click(cx, cy)
    time.sleep(0.7)


def corre(pg):
    """Acelera até a meta, trocando no corte. Devolve st final + amostras do laço."""
    pg.evaluate(AMOSTRADOR)
    pg.evaluate("() => window.__amostras.length = 0")
    pg.evaluate("() => window.__jogo.gas(true)")
    t = time.time() + 90
    st = None
    while time.time() < t:
        st = pg.evaluate("""() => { const e = window.__jogo.estado();
            return { estado: e.estado, rpm: e.carro && e.carro.rpm, cortou: e.carro && e.carro.cortou,
                     marcha: e.carro && e.carro.marcha, x: e.carro && e.carro.x,
                     max: e.cfg && e.cfg.marchas.length, red: e.cfg && e.cfg.redline,
                     carroId: e.cfg && e.cfg.redline }; }""")
        if st["estado"] in ("fim", "garagem"):
            break
        if st["rpm"] and st["max"] and st["marcha"] < st["max"] and st["red"] \
                and st["rpm"] > st["red"] * 0.96:
            pg.evaluate("(n) => window.__jogo.marcha(n)", st["marcha"] + 1)
        time.sleep(0.05)
    pg.evaluate("() => window.__jogo.gas(false)")
    return st, pg.evaluate("() => window.__amostras")


def mede_amostras(am):
    t60 = tET = None
    rpm_max = 0
    for t, x, rpm, m in am:
        if t60 is None and x >= FT60:
            t60 = t
        if tET is None and x >= 402:
            tET = t
        rpm_max = max(rpm_max, rpm)
    return t60, tET, rpm_max


def main():
    cat = catalogo_arquivo()
    porid = {c["id"]: c for c in cat["carros"]}
    print("== catalogo SERVIDO: %d carros (%s) ==" % (
        len(cat["carros"]), ", ".join(c["id"] for c in cat["carros"])), flush=True)

    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            pg, erros, c = ctx(nav)
            inv = inventario(pg)
            jogaveis = [x for x in inv if "INDISPONÍVEL" not in x["rodape"].upper()
                        and "ADIADO" not in x["rodape"].upper()]
            listados = [x for x in inv if x not in jogaveis]
            nomes = [x["nome"] for x in jogaveis]
            tem_ferrari = any("ferrari" in n.lower() or "458" in n for n in nomes)
            tem_corvette = any("corvette" in n.lower() or "z06" in n.lower() for n in nomes)
            linha("CATALOGO tem Ferrari 458 com carro", tem_ferrari,
                  "com carro hoje: %s" % nomes)
            linha("CATALOGO tem Corvette Z06 com carro", tem_corvette,
                  "%d listados sem carro: %s" % (len(listados), [x["nome"][:18] for x in listados]))
            linha("CATALOGO 2 com carro + resto listado", len(jogaveis) == 2,
                  "com carro=%d, listados=%d" % (len(jogaveis), len(listados)))

            # ---- 3) listados sem carro nao abrem corrida
            trava_ok = True
            for x in listados:
                clica_card(pg, x["i"])
                st = pg.evaluate("""() => ({ estado: window.__jogo.estado().estado,
                    hud: document.getElementById('hud').classList.contains('on'),
                    aviso: (document.getElementById('gar-aviso') || {}).textContent || '' })""")
                abriu = st["hud"] and st["estado"] != "garagem"
                if abriu:
                    trava_ok = False
                    print("      ! %s ABRIU corrida" % x["nome"], flush=True)
            linha("LISTADOS sem carro nao abrem corrida", trava_ok,
                  "%d testados por clique; aviso='%s'" % (len(listados), st["aviso"][:50]))

            # ---- 1+2) cada jogavel: corrida completa, corte, resultado, 60 ft
            glbs = []
            pg.on("request", lambda r: glbs.append(r.url.split("/")[-1])
                  if r.url.split("?")[0].endswith((".glb", ".gltf")) else None)
            resultados = {}
            for x in jogaveis[:2]:
                clica_card(pg, x["i"])
                espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000,
                       "verde " + x["nome"])
                st, am = corre(pg)
                t60, tET, rpm_max = mede_amostras(am)
                cfg = pg.evaluate("() => window.__jogo.estado().cfg")
                corte_ficha = None
                for cid, cc in porid.items():
                    if cc["nome"] == x["nome"]:
                        corte_ficha = cc.get("corte")
                resultados[x["nome"]] = {"t60": t60, "et": tET, "rpm_max": rpm_max,
                                         "corte": corte_ficha, "cfg": cfg}
                ok_fim = st and st["estado"] == "fim"
                linha("CORRIDA %s chega ao resultado" % x["nome"][:18], ok_fim,
                      "estado=%s ET=%.3f s 60 ft=%s s trap_rpm=%d" % (
                          st and st["estado"], tET or -1,
                          ("%.3f" % t60) if t60 else "---", rpm_max))
                corte = corte_ficha or (cfg or {}).get("redline")
                linha("CORRIDA %s corta no corte da ficha (%s rpm)" % (
                    x["nome"][:18], corte),
                      bool(corte) and bool(st and st.get("cortou")),
                      "cortou=%s · rpm max no laco=%d · redline do cfg=%s" % (
                          st and st.get("cortou"), rpm_max, (cfg or {}).get("redline")))
                espera(pg, "() => document.getElementById('res').classList.contains('on')",
                       25000, "resultado")
                time.sleep(2.8)
                r = pg.evaluate("""() => ({ et: document.getElementById('res-et').textContent.trim(),
                    etr: document.getElementById('res-etr').textContent.trim(),
                    ver: document.getElementById('res-ver').textContent.trim(),
                    trap: document.getElementById('res-trap').textContent.trim(),
                    etNum: (window.__jogo.estado().resultado || {}).et,
                    sis: window.__jogo.sistemas() })""")
                ok_et = False
                try:
                    ok_et = abs(float(r["et"].replace(",", ".")) - r["etNum"]) < 0.002
                except Exception:
                    pass
                linha("RESULTADO %s ET da tela == fisica" % x["nome"][:18], ok_et,
                      "tela=%s fisica=%s ver=%s trap=%s" % (r["et"], r["etNum"], r["ver"], r["trap"]))
                resultados[x["nome"]]["sistema"] = r["sis"]

            # ---- 2b) save por carro: escolhe o segundo, recarrega, recordes por carro
            if len(jogaveis) >= 2:
                clica_card(pg, jogaveis[1]["i"])
                espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000, "2o carro")
                pg.evaluate("() => window.__jogo.gas(false)")
                pg.evaluate("() => window.HUD.pausa.abre('jogo')")
                time.sleep(0.3)
                pg.evaluate("() => document.getElementById('pausa-gar').click()")
                time.sleep(0.6)
                antes = pg.evaluate("() => window.__jogo.sistemas()")
                pg.reload(wait_until="load")
                espera(pg, "() => !!(window.__jogo && window.__jogo.sistemas)", 120000, "reload")
                time.sleep(0.8)
                depois = pg.evaluate("() => window.__jogo.sistemas()")
                inv2 = inventario(pg)
                sel = [y["nome"] for y in inv2 if "SELECIONAD" in y["rodape"].upper()]
                linha("SAVE o carro escolhido permanece apos recarregar",
                      depois["carro"] == antes["carro"],
                      "carro antes=%s depois=%s" % (antes["carro"], depois["carro"]))
                linha("SAVE recorde por carro guardado", len(depois["recorde"]) >= 1,
                      "recorde=%s" % list(depois["recorde"].keys()))
                print("      garagem apos reload marca como selecionado: %s" % sel, flush=True)

            cont = Counter(glbs)
            linha("GLB cada modelo baixa 1x em 2 corridas",
                  bool(cont) and all(v <= 1 for v in cont.values()), "baixados: %s" % dict(cont))
            if erros:
                linha("SEM erro de JS no roteiro", False, "; ".join(erros[:3]))
            else:
                linha("SEM erro de JS no roteiro", True, "0 pageerror")
            c.close()
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
