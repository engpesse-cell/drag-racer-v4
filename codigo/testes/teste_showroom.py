#!/usr/bin/env python3
"""QA do SHOWROOM (exposição) + das duas carteiras — medido na página do jogo.

O que se mede aqui:
  R1 abre a exposição                 — estado 'exposicao', painel #expo 'on', garagem sai
  R2 carteira de entrada              — primeira visita começa com 250 Cr
  R3 gate de custo                     — seção de 500 Cr é recusada com 250 na carteira
  R4 expor seção de 100 Cr            — cobra 100 (250 -> 150) e entra no palco
  R5 o tempo rende                    — crédito e visitantes sobem com o relógio
  R6 fechar credita UMA vez           — saldo sobe; fechar de novo não credita outra vez
  R7 os dois cofres                   — o crédito do showroom é `arrancada_carteira`;
                                        o da garagem é `arrancada.save.v2`. Nada move um
                                        para o outro: mede-se que a carteira da garagem
                                        não muda e que o saldo do showroom não compra carro.
  R8 saída limpa                      — volta para a garagem, sem HUD e sem painel por cima

R7 é o portão que interessa ao Designer de Sistemas: são dois "Cr" que não se falam.
Se for desenho, o dump abaixo é a prova para registrar; se não for, é defeito de economia.

Uso: python3 teste_showroom.py
"""

import sys

from playwright.sync_api import sync_playwright

from qa_base import abre, carro_do_dono, espera, lanca, linha, resumo

ESTADO = """() => {
  const s = window.__jogo.estado();
  const ex = window.__jogo.expo();
  const sis = window.__jogo.sistemas();
  return { estado: s.estado,
           painel: document.getElementById('expo') ? document.getElementById('expo').classList.contains('on') : null,
           garagem: document.getElementById('garagem').classList.contains('on'),
           hud: document.getElementById('hud').classList.contains('on'),
           expo: ex, garagemCr: sis.cr, carro: sis.carro, tem: sis.tem,
           carteira: JSON.parse(localStorage.getItem('arrancada_carteira') || 'null'),
           save: sis.salvo };
}"""


def main():
    with sync_playwright() as pw:
        nav = lanca(pw)
        pg, erros = abre(nav)
        carro = carro_do_dono(pg)

        # ---------------------------------------------------------------- R1/R2
        pg.evaluate("(id) => window.__jogo.exposicao(id)", carro)
        abriu = espera(pg, "() => window.__jogo.expo().aberto === true", 20000, "painel da exposição")
        e = pg.evaluate(ESTADO)
        linha("R1 exposição abre e a garagem sai",
              abriu and e["estado"] == "exposicao" and e["painel"] is True and not e["garagem"],
              "estado=%s painel=%s garagem=%s" % (e["estado"], e["painel"], e["garagem"]))
        linha("R2 carteira de entrada = 250 Cr na primeira visita",
              e["expo"]["saldo"] == 250,
              "saldo=%s carteira=%s" % (e["expo"]["saldo"], e["carteira"]))

        # ---------------------------------------------------------------- R3
        clicou = pg.evaluate("""() => { const b = Array.from(document.querySelectorAll('#exGrade button'))
            .find(x => /Main Floor/i.test(x.textContent)); if (!b) return false; b.click(); return true; }""")
        pg.wait_for_timeout(400)
        e = pg.evaluate(ESTADO)
        linha("R3 seção de 500 Cr é recusada com 250 na carteira",
              clicou and e["expo"]["secao"] is None and e["expo"]["saldo"] == 250,
              "clicou=%s secao=%s saldo=%s" % (clicou, e["expo"]["secao"], e["expo"]["saldo"]))

        # ---------------------------------------------------------------- R4
        pg.evaluate("() => Array.from(document.querySelectorAll('#exGrade button'))"
                    ".find(b => /Hi-Rev/i.test(b.textContent)).click()")
        pg.wait_for_timeout(400)
        e = pg.evaluate(ESTADO)
        linha("R4 expor Hi-Rev cobra 100 Cr (250 -> 150)",
              e["expo"]["secao"] == "hirev" and e["expo"]["saldo"] == 150,
              "secao=%s saldo=%s" % (e["expo"]["secao"], e["expo"]["saldo"]))

        # ---------------------------------------------------------------- R5
        t0 = pg.evaluate("() => window.__jogo.expo().total")
        pg.wait_for_timeout(9000)
        e = pg.evaluate(ESTADO)
        t1 = e["expo"]["total"]
        # Hi-Rev paga 8 Cr por minuto: 9 s ~ 1,2 Cr
        linha("R5 o tempo rende crédito no palco",
              t1 > t0 + 0.8,
              "total %.2f -> %.2f Cr em 9 s (8 Cr/min)" % (t0, t1))

        # ---------------------------------------------------------------- R6
        antes = pg.evaluate("() => window.__jogo.expoFechar()")
        depois = pg.evaluate("() => window.__jogo.expoFechar()")
        linha("R6 fechar credita UMA vez",
              antes["cr"] > 150 and depois["cr"] == antes["cr"] and antes["expo"] == 1,
              "saldo 150 -> %s Cr (expo=%s); segundo fechar = %s Cr" %
              (antes["cr"], antes["expo"], depois["cr"]))

        # ---------------------------------------------------------------- R8
        e = pg.evaluate(ESTADO)
        linha("R8 saída limpa: garagem de volta, sem painel nem HUD por cima",
              e["estado"] == "garagem" and e["garagem"] and not e["painel"] and not e["hud"],
              "estado=%s garagem=%s painel=%s hud=%s" % (e["estado"], e["garagem"], e["painel"], e["hud"]))

        # ---------------------------------------------------------------- R7
        saldo_expo = pg.evaluate("() => window.__jogo.expo().saldo")
        cr_garagem = pg.evaluate("() => window.__jogo.sistemas().cr")
        preco = pg.evaluate("() => window.__jogo.catalogo().find(c => c.id === 'civic').preco")
        comprou = pg.evaluate("() => window.__jogo.compra('civic')")
        depois_compra = pg.evaluate("() => window.__jogo.sistemas()")
        linha("R7 o crédito do showroom não é o crédito da garagem",
              cr_garagem == 0 and saldo_expo > 150 and not comprou["ok"],
              "showroom=%s Cr · garagem=%s Cr · civic custa %s · comprou=%s (tem=%s)" %
              (saldo_expo, cr_garagem, preco, comprou["ok"], "civic" in depois_compra["tem"]))

        graves = [x for x in erros if "favicon" not in x]
        linha("R9 sem erro de JavaScript na exposição", not graves, " | ".join(graves[:3]))
        pg.context.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
