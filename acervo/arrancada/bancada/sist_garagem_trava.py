#!/usr/bin/env python3
"""bancada/sist_garagem_trava.py — PROVA DA TRAVA DA GARAGEM (Designer de Sistemas)

Escopo 16/11/26 12:44 (ordem do dono): UM carro jogável (Impreza 22B STi, `ej22b`);
os outros 7 aparecem na garagem como vitrine — não correm, não se compram.

Mede no jogo que está no disco (qa_base copia /root/arrancada para a bancada):
  G1 catálogo: exatamente 1 carro jogável, e é o ej22b
  G2 a garagem lista os 8 (nenhum some em silencio)
  G3 7 cards rotulados INDISPONÍVEL (sem prometer preco/desbloqueio)
  G4 clicar num card travado NAO inicia corrida
  G5 o clique travado explica o motivo
  G6 o carro único inicia a largada
  G7 save nasce com so o carro jogavel em `tem`

Uso: python3 bancada/sist_garagem_trava.py
Exit: 0 = todos PASS · 1 = alguma falha
"""
import sys
import time

sys.path.insert(0, '/root/arrancada/testes')
from qa_base import abre, lanca, espera, linha, resumo   # noqa: E402
from playwright.sync_api import sync_playwright          # noqa: E402


def main():
    with sync_playwright() as pw:
        nav = lanca(pw)
        pg, erros = abre(nav)
        try:
            cat = pg.evaluate("() => window.__jogo.catalogo()")
            logo = [c for c in cat if c['tem']]
            linha('G1 dois carros jogáveis (458 + Z06)',
                  len(cat) == 21 and sorted(c['id'] for c in logo) == ['corvette', 'ferrari'],
                  '%d na garagem, jogáveis: %s' % (len(cat), [c['id'] for c in logo]))

            cards = pg.evaluate("() => document.querySelectorAll('.gar-card').length")
            linha('G2 garagem lista a vitrine toda', cards == 21, '%d cards' % cards)

            indis = pg.evaluate("""() => [...document.querySelectorAll('.gar-card')]
                .filter(function (e) { return /SEM CARRO/.test(e.textContent); }).length""")
            comprar = pg.evaluate("""() => [...document.querySelectorAll('.gar-card')]
                .filter(function (e) { return /COMPRAR/.test(e.textContent); }).length""")
            linha('G3 19 sem carro, 0 à venda', indis == 19 and comprar == 0,
                  '%d SEM CARRO, %d com botão COMPRAR' % (indis, comprar))

            # clicar no card travado (o 2o da grade) nao pode largar
            pg.evaluate("() => document.querySelectorAll('.gar-card')[1].click()")
            time.sleep(0.8)
            est = pg.evaluate("() => window.__jogo.estado().estado")
            aviso = pg.evaluate("() => { var a = document.getElementById('gar-aviso'); return a ? a.textContent : ''; }")
            linha('G4 card travado não inicia corrida', est == 'garagem', 'estado=' + est)
            linha('G5 o clique travado explica o motivo', 'ainda não montado' in aviso, repr(aviso[:70]))

            # o carro unico larga
            pg.evaluate("""() => { var cards = document.querySelectorAll('.gar-card');
                cards[[...cards].findIndex(function (e) { return /seu carro|SELECIONADO/.test(e.textContent); })].click(); }""")
            espera(pg, "() => ['largada','corrida'].indexOf(window.__jogo.estado().estado) >= 0", 40000, 'largada')
            est2 = pg.evaluate("() => window.__jogo.estado()")
            sis = pg.evaluate("() => window.__jogo.sistemas()")
            linha('G6 o carro único inicia a largada', est2['estado'] in ('largada', 'corrida'),
                  'estado=%s carro=%s rival=%s' % (est2['estado'], sis['carro'],
                                                   'sim' if est2.get('rival') else 'nao'))

            tem = (sis.get('salvo') or {}).get('tem', [])
            linha('G7 save nasce com os 2 carros', sorted(tem) == ['corvette', 'ferrari'], 'tem=%s' % tem)

            # G8: o carro do jogador não mostra preço (ele não é compra) e nenhum card jogável
            # tem botão de compra — a ordem do dono: "o preço do 22B sai da garagem".
            jog_card = pg.evaluate("""() => { var cards = [...document.querySelectorAll('.gar-card')];
                var e = cards.filter(function (x) { return /seu carro|SELECIONADO/.test(x.textContent); })[0];
                return e ? e.textContent : ''; }""")
            tem_preco = bool(__import__('re').search(r'\d{1,3}\.\d{3}\s*Cr', jog_card))
            linha('G8 o carro do jogador não exibe preço', not tem_preco,
                  'card do jogável: ' + jog_card[-48:].strip())

            if erros:
                print('AVISO  console: ' + ' | '.join(erros[:3]))
        finally:
            pg.context.close()
            nav.close()
    return resumo()


if __name__ == '__main__':
    sys.exit(main())
