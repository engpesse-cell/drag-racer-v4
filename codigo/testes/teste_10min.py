#!/usr/bin/env python3
"""10 MINUTOS DE JOGO SEM `pageerror` — com motivo registrado no `diag.js`.

Loop real (nada de ficar parado): garagem -> corrida (gas + troca) -> resultado ->
CORRER DE NOVO -> ... , com idas a pausa, ao menu e config, e dois recarregamentos.
A cada volta recolhe: pageerror, console.error, requestfailed, ARQ_DIAG.falhas()
(que tem de vir com `onde` e `motivo`), corridas completas e o md5 do build servido.

Uso: python3 teste_10min.py [minutos]
"""

import hashlib
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_jogo/index_lab.html")
LAB = os.environ.get("ARRANCADA_QA_LAB", "/var/www/bancada/_qa_pub")


def md5(p):
    try:
        with open(p, "rb") as f:
            return hashlib.md5(f.read()).hexdigest()[:12]
    except Exception:
        return "?"


def main():
    minutos = float(sys.argv[1]) if len(sys.argv) > 1 else 10.0
    fim = time.time() + minutos * 60
    erros, falhas_req, diag, corridas, reloads = [], [], [], 0, 0
    md5_ini = {"jogo.js": md5(LAB + "/jogo.js"), "carros.json": md5(LAB + "/carros.json"),
               "hud.js": md5(LAB + "/hud.js"), "index.html": md5(LAB + "/index.html")}
    print("build medido (md5 servido): %s" % md5_ini, flush=True)

    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        c = nav.new_context(viewport={"width": 1440, "height": 900})
        pg = c.new_page()
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           " JSON.stringify({som:false,qualidade:'baixo'}));")
        pg.on("pageerror", lambda e: erros.append("pageerror: " + str(e)[:160]))
        pg.on("console", lambda m: erros.append("console: " + m.text[:160])
              if m.type == "error" else None)
        def _falhou_req(r):
            falhas_req.append(r.url.split("/")[-1][:40] + " " + str(r.failure or ""))

        pg.on("requestfailed", _falhou_req)
        pg.goto(BASE, wait_until="load", timeout=120000)
        espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")

        volta = 0
        while time.time() < fim:
            volta += 1
            try:
                # recolhe o diag antes de qualquer coisa
                d = pg.evaluate("() => (window.ARQ_DIAG ? window.ARQ_DIAG.falhas() : null)")
                if d:
                    diag.extend(d)

                # garagem -> corrida
                pg.evaluate("""() => { if (window.HUD.menu.aberto()) window.HUD.menu.fecha();
                    const cs = Array.from(document.querySelectorAll('#garagem .gar-card'));
                    const i = cs.findIndex(function (c) { return /22B/.test(c.textContent); });
                    cs[Math.max(0, i)].click(); }""")
                espera(pg, "() => ['largada','corrida'].includes(window.__jogo.estado().estado)",
                       60000, "largada")

                # corre: gas + troca no corte
                pg.evaluate("() => window.__jogo.gas(true)")
                t = time.time() + 60
                while time.time() < t:
                    st = pg.evaluate("""() => { const e = window.__jogo.estado();
                        return { estado: e.estado, rpm: e.carro && e.carro.rpm,
                                 marcha: e.carro && e.carro.marcha,
                                 max: e.cfg && e.cfg.marchas.length,
                                 red: e.cfg && e.cfg.redline }; }""")
                    if st["estado"] in ("fim", "garagem"):
                        break
                    if st["rpm"] and st["max"] and st["marcha"] < st["max"] and st["red"] \
                            and st["rpm"] > st["red"] * 0.96:
                        pg.evaluate("(n) => window.__jogo.marcha(n)", st["marcha"] + 1)
                    time.sleep(0.06)
                pg.evaluate("() => window.__jogo.gas(false)")

                if pg.evaluate("() => document.getElementById('res').classList.contains('on')"):
                    corridas += 1
                    time.sleep(2.6)
                    if volta % 3 == 0:                 # de vez em quando: pausa e menu
                        pg.evaluate("() => document.getElementById('res-garagem').click()")
                        time.sleep(0.5)
                        pg.evaluate("() => window.HUD.menu.abre()")
                        time.sleep(0.4)
                        pg.evaluate("() => window.HUD.menu.fecha()")
                    else:
                        pg.evaluate("() => document.getElementById('res-denovo').click()")
                        espera(pg, "() => window.__jogo.estado().estado === 'corrida'",
                               40000, "retry")
                        pg.keyboard.press("Escape")
                        time.sleep(0.4)
                        pg.evaluate("() => document.getElementById('pausa-gar').click()")
                        time.sleep(0.5)

                if volta % 5 == 0:                     # recarregar faz parte do roteiro
                    pg.reload(wait_until="load")
                    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "reload")
                    reloads += 1
            except Exception as e:
                erros.append("roteiro: %s: %s" % (type(e).__name__, str(e)[:120]))
                try:
                    pg.reload(wait_until="load")
                    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "reload-pos-erro")
                    reloads += 1
                except Exception:
                    break
        c.close()
        nav.close()

    md5_fim = {"jogo.js": md5(LAB + "/jogo.js"), "carros.json": md5(LAB + "/carros.json"),
               "hud.js": md5(LAB + "/hud.js"), "index.html": md5(LAB + "/index.html")}
    linha("10MIN build nao mudou durante o teste", md5_ini == md5_fim,
          "inicio=%s fim=%s" % (md5_ini, md5_fim))
    linha("10MIN %.0f min de jogo sem pageerror" % minutos, not erros,
          "voltas=%d corridas=%d reloads=%d erros=%d%s" % (
              volta, corridas, reloads, len(erros),
              (": " + " | ".join(erros[:3])) if erros else ""))
    linha("10MIN toda falha com motivo no diag.js", not diag or all(
        d.get("onde") and d.get("motivo") for d in diag),
          "diag=%d %s" % (len(diag), diag[:2]))
    linha("10MIN nenhum request falhou", not falhas_req,
          "falhas=%d %s" % (len(falhas_req), falhas_req[:2]))
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
