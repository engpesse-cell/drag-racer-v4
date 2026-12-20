#!/usr/bin/env python3
"""CORTE NO CORTE — cada carro jogável tem de cortar no giro da ficha, sem trocar.

Método: entra na corrida, segura o acelerador SEM trocar de marcha e amostra rpm/
`cortou` a cada 50 ms por 8 s. O giro tem de parar no `corte` do `carros.json`
(tolerância 250 rpm) e a flag `cortou` tem de ficar verdadeira em algum momento.

Antes este portão era medido com troca de marcha automática no corte — nesse método o
carro nunca chega no limitador e "não corta" é erro do teste, não do jogo.

Uso: python3 teste_corte.py
"""

import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_pub/index_lab.html")
LAB = os.environ.get("ARRANCADA_QA_LAB", "/var/www/bancada/_qa_pub")
TOL = 250


def main():
    with open(os.path.join(LAB, "carros.json"), encoding="utf-8") as f:
        cat = json.load(f)
    porid = {c["id"]: c for c in cat["carros"]}

    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        c = nav.new_context(viewport={"width": 1440, "height": 900})
        pg = c.new_page()
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           " JSON.stringify({som:false,qualidade:'baixo'}));")
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:120]))
        pg.goto(BASE, wait_until="load", timeout=120000)
        espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
        espera(pg, "() => document.getElementById('garagem').classList.contains('on')", 60000, "garagem")
        pg.evaluate("() => { if (window.HUD.menu.aberto()) window.HUD.menu.fecha(); }")
        time.sleep(0.4)

        inv = pg.evaluate("""() => Array.from(document.querySelectorAll('#garagem .gar-card'))
            .map(function (c, i) { const ft = c.querySelectorAll('.gc-ft');
              return { i: i, nome: (c.querySelector('.gc-nome') || {}).textContent || '?',
                       rodape: ((ft[1] || {}).textContent || '').trim() }; })""")
        jogaveis = [x for x in inv if "INDISPONÍVEL" not in x["rodape"].upper()]

        for x in jogaveis:
            carro = next((cc for cc in porid.values() if cc["nome"] == x["nome"]), None)
            corte = carro and carro.get("corte")
            loc = pg.locator("#garagem .gar-card").nth(x["i"])
            cx, cy = loc.evaluate("""(e) => { e.scrollIntoView({block:'center'});
                const q = e.getBoundingClientRect();
                return [q.left + q.width / 2, q.top + q.height / 2]; }""")
            pg.mouse.click(cx, cy)
            espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 90000,
                   "verde " + x["nome"])
            pg.evaluate("() => window.__jogo.gas(true)")
            rpm_max, cortou, n_corte, t0 = 0, False, 0, time.time()
            while time.time() - t0 < 8:
                s = pg.evaluate("""() => { const e = window.__jogo.estado();
                    return { rpm: e.carro && e.carro.rpm, cortou: e.carro && e.carro.cortou,
                             marcha: e.carro && e.carro.marcha }; }""")
                if s["rpm"]:
                    rpm_max = max(rpm_max, s["rpm"])
                if s["cortou"]:
                    cortou = True
                    n_corte += 1
                time.sleep(0.05)
            pg.evaluate("() => window.__jogo.gas(false)")
            pg.evaluate("() => window.HUD.pausa.abre('jogo')")
            time.sleep(0.4)
            pg.evaluate("() => document.getElementById('pausa-gar').click()")
            time.sleep(0.6)

            ok = bool(corte) and cortou and abs(rpm_max - corte) <= TOL
            linha("CORTE %s (ficha %s rpm)" % (x["nome"][:20], corte), ok,
                  "rpm max sem trocar = %d · cortou=%s (%d amostras) · desvio=%s rpm · 1a marcha" % (
                      rpm_max, cortou, n_corte,
                      ("%+d" % (rpm_max - corte)) if corte else "?"))
        if erros:
            linha("SEM erro de JS no teste de corte", False, "; ".join(erros[:3]))
        c.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
