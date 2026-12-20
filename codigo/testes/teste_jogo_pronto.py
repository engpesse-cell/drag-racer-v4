#!/usr/bin/env python3
"""PORTÃO "JOGO PRONTO" — escopo novo do dono (16/11 12:44): UM CARRO SÓ (22B).

Mede, sem consertar:

A) GARAGEM COMO O AMIGO ENCONTRA (save limpo): quantos carros aparecem, quantos são
   jogáveis, quanto custa cada um, e o que acontece quando se tenta entrar em CADA UM.
   Critério do escopo novo: 1 jogável (ej22b) + 7 listados e travados.

B) FLUXO INTEIRO COM O 22B: menu -> garagem -> corrida -> resultado -> pausa ->
   retry -> save/recarregar, em desktop 1440x900 e celular 390x844.
   Mede ET, 60 ft (x >= 18,288 m amostrado no laço real), velocidade final,
   coerência do resultado, prêmio pago e save.

C) INVENTÁRIO do que falta para "jogar com um amigo" (reusa o grep do teste_prontidao).

Setup de teste declarado: o 22B custa 144.000 Cr e não é possuído num save limpo, então
o fluxo B roda com o SAVE INJETADO (tem=['ej22b']). Isso é setup, não produto: o relatório
diz qual é o caminho real de hoje.

Uso:  python3 teste_jogo_pronto.py [--sem-rapido]
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import carro_do_dono, espera, lanca, linha, resumo  # noqa: E402
from teste_prontidao import inventario  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_jogo/index_lab.html")
SAVE = "arrancada.save.v2"
CFG = "arrancada.cfg.v1"
ALVO_ID = "ej22b"          # carro único do escopo novo
FT60 = 18.288              # 60 pés em metros
DIST = 402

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
        if (isFinite(t)) window.__amostras.push([t, e.carro.x, e.carro.v, e.carro.marcha]);
      }
    } catch (err) {}
    requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
}
"""


def ctx_novo(nav, celular, save=None):
    vp = {"width": 390, "height": 844} if celular else {"width": 1440, "height": 900}
    ctx = nav.new_context(viewport=vp, has_touch=celular, is_mobile=celular)
    pg = ctx.new_page()
    pg.add_init_script("localStorage.setItem('%s', JSON.stringify({som:false,qualidade:'baixo'}));" % CFG)
    if save is not None:
        pg.add_init_script("localStorage.setItem('%s', JSON.stringify(%s));"
                           % (SAVE, save))
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(BASE, wait_until="load", timeout=90000)
    espera(pg, "() => !!(window.__jogo && window.HUD && window.__jogo.catalogo)", 90000, "boot")
    espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 60000, "garagem")
    return pg, erros


def save_22b():
    return ("{\"v\":2,\"cr\":0,\"carro\":\"%s\",\"tem\":[\"%s\"],\"vitorias\":0,"
            "\"corridas\":0,\"recorde\":{},\"ts\":0}" % (ALVO_ID, ALVO_ID))


def garagem(pg):
    """Fecha o menu e devolve o inventário medido da garagem."""
    pg.evaluate("() => window.HUD.menu.fecha()")
    time.sleep(0.2)
    return pg.evaluate("""() => {
      const cards = Array.from(document.querySelectorAll('#garagem .gar-card'));
      return {
        cards: cards.length,
        itens: cards.map(function (c) {
          const q = c.getBoundingClientRect();
          const txt = c.textContent.replace(/\\s+/g, ' ').trim();
          return {
            nome: (c.querySelector('.gc-nome') || {}).textContent || '?',
            rodape: (c.querySelectorAll('.gc-ft')[1] || {}).textContent || '',
            texto: txt.slice(0, 120),
            w: +q.width.toFixed(0), h: +q.height.toFixed(0),
            dentro: q.left >= -1 && q.top >= -1 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1
          };
        })
      };
    }""")


def clica(pg, seletor, indice=None, celular=False, espera_ms=600):
    """Clique/toque REAL no centro do elemento (mouse no desktop, dedo no celular).

    Nao uso locator.click() nem scroll_into_view_if_needed(): as duas esperam
    "elemento estavel" e esta pagina anima (garagem/hud com keyframes), o que
    estoura o timeout. Aqui o scroll e' por JS e o clique e' um ponto na tela —
    o mesmo que o dedo do jogador faz, sem as travas de actionability.
    """
    loc = pg.locator(seletor)
    if indice is not None:
        loc = loc.nth(indice)
    loc.evaluate("(e) => e.scrollIntoView({block: 'center', inline: 'center'})")
    time.sleep(0.35)
    cx, cy = loc.evaluate("""(e) => { const q = e.getBoundingClientRect();
        return [q.left + q.width / 2, q.top + q.height / 2]; }""")
    vp = pg.viewport_size
    cx = max(1.0, min(cx, vp["width"] - 1.0))
    cy = max(1.0, min(cy, vp["height"] - 1.0))
    if celular:
        pg.touchscreen.tap(cx, cy)
    else:
        pg.mouse.click(cx, cy)
    time.sleep(espera_ms / 1000.0)
    return loc


def tenta_entrar(pg, indice, celular=False):
    """Clica no card i (toque/clique de verdade, com o scroll que o jogador faria) e
    devolve o que aconteceu: estado do jogo + aviso na tela."""
    clica(pg, "#garagem .gar-card", indice, celular)
    return pg.evaluate("""() => {
      const e = window.__jogo.estado();
      const aviso = document.getElementById('gar-aviso');
      return { estado: e.estado,
               hud: document.getElementById('hud').classList.contains('on'),
               garagem: document.getElementById('garagem').classList.contains('on'),
               aviso: aviso ? aviso.textContent.trim() : '' };
    }""")


def corrida(pg, rotulo):
    """Corre até a meta e devolve as medidas do laço real (ET, 60 ft, marchas)."""
    pg.evaluate(AMOSTRADOR)
    pg.evaluate("() => window.__amostras.length = 0")
    pg.evaluate("() => window.__jogo.gas(true)")
    # troca de marcha no corte do carro, como um jogador faria
    fim = time.time() + 90
    st = None
    while time.time() < fim:
        st = pg.evaluate("""() => { const e = window.__jogo.estado();
            return { estado: e.estado, rpm: e.carro && e.carro.rpm,
                     marcha: e.carro && e.carro.marcha, x: e.carro && e.carro.x,
                     max: e.cfg && e.cfg.marchas.length, red: e.cfg && e.cfg.redline }; }""")
        if st["estado"] in ("fim", "garagem"):
            break
        if st["rpm"] and st["max"] and st["marcha"] < st["max"] and st["red"] \
                and st["rpm"] > st["red"] * 0.96:
            pg.evaluate("(n) => window.__jogo.marcha(n)", st["marcha"] + 1)
        time.sleep(0.05)
    pg.evaluate("() => window.__jogo.gas(false)")
    amostras = pg.evaluate("() => window.__amostras")
    return st, amostras


def mede_laço(amostras):
    """60 ft e ET lidos da curva x(t) do jogo real (amostra por quadro)."""
    t60 = None
    tET = None
    for t, x, v, m in amostras:
        if t60 is None and x >= FT60:
            t60 = t
        if tET is None and x >= DIST:
            tET = t
    return t60, tET


def fluxo_22b(nav, celular):
    ep = "celular" if celular else "desktop"
    pg, erros = ctx_novo(nav, celular, save=save_22b())
    try:
        inv = garagem(pg)
        # ---- menu -> garagem pelo BOTAO (o caminho do jogador)
        pg.evaluate("() => window.HUD.menu.abre()")
        time.sleep(0.3)
        clica(pg, "#bt-entrar", None, celular, 500)
        linha("FLUXO %s menu->garagem pelo botao ENTRAR" % ep,
              pg.evaluate("() => !window.HUD.menu.aberto() && "
                          "document.getElementById('garagem').classList.contains('on')"),
              "menu.aberto=%s" % pg.evaluate("() => window.HUD.menu.aberto()"))

        card22 = [i for i, c in enumerate(inv["itens"]) if "22B" in c["nome"]]
        linha("FLUXO %s 22B aparece na garagem" % ep, bool(card22),
              "cards=%d, 22B no indice %s" % (inv["cards"], card22))

        if card22:
            clica(pg, "#garagem .gar-card", card22[0], celular, 800)
            espera(pg, "() => document.getElementById('hud').classList.contains('on')",
                   30000, "largada do 22B")
            linha("FLUXO %s 22B entra na corrida pelo card" % ep, True, "hud on")
        else:
            return

        st, amostras = corrida(pg, ep)
        t60, tET = mede_laço(amostras)
        linha("FLUXO %s 22B cruza a meta (estado=fim)" % ep, st and st["estado"] == "fim",
              "estado=%s x=%s" % (st and st["estado"], st and st["x"]))
        linha("FLUXO %s ET medido no laco real" % ep, tET is not None,
              "ET=%.3f s (ultimo x=%s, n=%d amostras)" % (
                  tET or -1, amostras[-1][1] if amostras else "?", len(amostras)))
        linha("FLUXO %s 60 ft medido (%.3f m)" % (ep, FT60), t60 is not None,
              "60 ft=%.3f s" % (t60 or -1))

        # ---- resultado
        espera(pg, "() => document.getElementById('res').classList.contains('on')",
               25000, "resultado")
        time.sleep(2.8)   # o rival e' medido ~2,2 s depois da chegada
        r = pg.evaluate("""() => ({
            ver: document.getElementById('res-ver').textContent.trim(),
            et: document.getElementById('res-et').textContent.trim(),
            etr: document.getElementById('res-etr').textContent.trim(),
            trap: document.getElementById('res-trap').textContent.trim(),
            reac: document.getElementById('res-reac').textContent.trim(),
            dif: document.getElementById('res-dif').textContent.trim(),
            etNum: (window.__jogo.estado().resultado || {}).et,
            res: window.__jogo.estado().resultado,
            sis: window.__jogo.sistemas()
        })""")
        et_tela = r["et"]
        ok_et = False
        try:
            ok_et = abs(float(et_tela.replace(",", ".")) - r["etNum"]) < 0.002
        except Exception:
            pass
        linha("FLUXO %s resultado: ET da tela == ET da fisica" % ep, ok_et,
              "tela=%s fisica=%s" % (et_tela, r["etNum"]))
        linha("FLUXO %s resultado: rival medido e veredito" % ep,
              r["etr"] not in ("…", "—") and r["ver"] in ("VITÓRIA", "DERROTA", "EMPATE"),
              "rival=%s ver=%s dif=%s trap=%s reac=%s" % (
                  r["etr"], r["ver"], r["dif"], r["trap"], r["reac"]))
        linha("FLUXO %s premio pago e save gravado" % ep,
              r["sis"]["premio"] is not None and r["sis"]["salvo"] is not None,
              "premio=%s pago=%s cr=%s corridas=%s" % (
                  r["sis"]["premio"], r["sis"]["pago"], r["sis"]["cr"],
                  r["sis"]["corridas"]))

        # ---- pausa (do resultado? nao: pausa e' na corrida) -> retry -> pausa
        clica(pg, "#res-denovo", None, celular, 300)
        espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 40000, "retry")
        st2 = pg.evaluate("() => window.__jogo.estado()")
        linha("FLUXO %s CORRER DE NOVO larga de novo" % ep,
              st2["estado"] == "corrida", "estado=%s reacao=%s" % (st2["estado"], st2["reacao"]))
        linha("FLUXO %s 2a largada nasce sem reacao (B1 no fluxo real)" % ep,
              st2["reacao"] is None, "reacao=%s" % st2["reacao"])

        pg.keyboard.press("Escape")
        time.sleep(0.6)
        pau = pg.evaluate("""() => ({aberta: window.HUD.pausa.aberta(),
            congelado: window.HUD.pausa.congelado(),
            x: (window.__jogo.estado().carro || {}).x})""")
        time.sleep(1.2)
        x2 = pg.evaluate("() => (window.__jogo.estado().carro || {}).x")
        linha("FLUXO %s pausa abre e CONGELA a corrida" % ep,
              pau["aberta"] and pau["congelado"] and abs((x2 or 0) - (pau["x"] or 0)) < 0.01,
              "aberta=%s congelado=%s x %.2f -> %.2f" % (
                  pau["aberta"], pau["congelado"], pau["x"] or 0, x2 or 0))
        clica(pg, "#pausa-gar", None, celular, 600)
        linha("FLUXO %s pausa->GARAGEM volta ao inicio do loop" % ep,
              pg.evaluate("() => document.getElementById('garagem').classList.contains('on')"))

        # ---- save / recarregar
        antes = pg.evaluate("() => window.__jogo.sistemas()")
        pg.reload(wait_until="load")
        espera(pg, "() => !!(window.__jogo && window.__jogo.sistemas)", 90000, "reload")
        time.sleep(0.8)
        depois = pg.evaluate("() => window.__jogo.sistemas()")
        linha("FLUXO %s save sobrevive ao recarregar" % ep,
              depois["corridas"] == antes["corridas"] and depois["carro"] == ALVO_ID
              and depois["cr"] >= antes["cr"],
              "corridas %s->%s carro=%s cr %s->%s recorde=%s" % (
                  antes["corridas"], depois["corridas"], depois["carro"],
                  antes["cr"], depois["cr"], list(depois["recorde"].keys())))
        if erros:
            linha("FLUXO %s sem erro de JS" % ep, False, "; ".join(erros[:3]))
        else:
            linha("FLUXO %s sem erro de JS" % ep, True, "0 pageerror")
    except Exception as e:
        linha("FLUXO %s abortou" % ep, False, "%s: %s" % (type(e).__name__, e))
    finally:
        pg.context.close()


def garagem_limpa(nav, celular):
    """A) Save limpo: o que o amigo encontra e o que acontece em cada card."""
    ep = "celular" if celular else "desktop"
    pg, erros = ctx_novo(nav, celular)
    try:
        inv = garagem(pg)
        def jogavel(c):
            r = c["rodape"].lower()
            return "seu carro" in r or "selecionado" in r
        jogaveis = [c["nome"] for c in inv["itens"] if jogavel(c)]
        linha("GARAGEM %s 8 carros listados" % ep, inv["cards"] == 8,
              "%d cards; jogaveis hoje=%s" % (inv["cards"], jogaveis))
        alvo = [c for c in inv["itens"] if "22B" in c["nome"]]
        linha("GARAGEM %s 22B jogavel num save limpo (escopo novo)" % ep,
              bool(alvo) and jogavel(alvo[0]),
              "rodape do 22B = '%s'" % (alvo[0]["rodape"].strip() if alvo else "sem card"))

        print("      inventario: %s" % "; ".join(
            "%s[%s]" % (c["nome"], c["rodape"].strip()[:36]) for c in inv["itens"]),
            flush=True)

        # tenta entrar em CADA card (o clique de verdade, no tamanho real da tela)
        for i, c in enumerate(inv["itens"]):
            r = tenta_entrar(pg, i, celular)
            jogou = r["hud"] and r["estado"] != "garagem"
            if "22B" in c["nome"]:
                esperado_jogavel = True
            else:
                esperado_jogavel = False
            ok = jogou == esperado_jogavel
            linha("ENTRAR %s · %s" % (ep, c["nome"][:26]), ok,
                  "%s (estado=%s, hud=%s, aviso='%s')" % (
                      "ENTROU E CORRE" if jogou else "travado", r["estado"], r["hud"],
                      r["aviso"][:54]))
            if jogou:   # nao deixa o jogo preso na corrida pra medir o proximo card:
                # recarrega (o save limpo volta igual) em vez de brigar com a pausa
                pg.reload(wait_until="load")
                espera(pg, "() => !!(window.__jogo && window.__jogo.catalogo)", 90000, "reload")
                espera(pg, "() => document.getElementById('garagem').classList.contains('on')",
                       60000, "garagem pos-reload")
                pg.evaluate("() => window.HUD.menu.fecha()")
                time.sleep(0.4)
        if erros:
            linha("GARAGEM %s sem erro de JS" % ep, False, "; ".join(erros[:3]))
    except Exception as e:
        linha("GARAGEM %s abortou" % ep, False, "%s: %s" % (type(e).__name__, e))
    finally:
        pg.context.close()


def main():
    print("== C) INVENTARIO 'jogar com um amigo' ==", flush=True)
    inventario()
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            for celular in (False, True):
                garagem_limpa(nav, celular)
                fluxo_22b(nav, celular)
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
