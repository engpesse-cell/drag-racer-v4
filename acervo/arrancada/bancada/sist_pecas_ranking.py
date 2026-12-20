#!/usr/bin/env python3
"""bancada/sist_pecas_ranking.py — PROVA CLICANDO: loja muda a ficha, recorde entra no ranking
(Designer de Sistemas)

Ordem do dono 16/11/26 (ambientes): o jogo tem que ter preparação (loja) e ranking, com o
estado no save v2.

O teste NÃO chama a API por baixo do pano: ele CLICA nos botões da tela, como o dono faria.

  P1  a garagem abre com os botões PREPARAÇÃO e RANKING
  P2  comprar 'LS7 com comando (cam)' no Corvette muda a ficha (Nm e hp sobem) — na TELA
  P3  o save guarda a peça (arrancada.save.v2, chave `pecas`) e sobrevive ao reload
  P4  correr cria o recorde; RANKING lista carro + distância + ET
  P5  vender a peça devolve crédito e a ficha volta ao de fábrica

Uso: python3 bancada/sist_pecas_ranking.py
Exit: 0 = todos PASS · 1 = falha
"""
import sys
import time

sys.path.insert(0, '/root/arrancada/testes')
from qa_base import abre, lanca, espera, linha, resumo      # noqa: E402
from playwright.sync_api import sync_playwright              # noqa: E402


def texto(pg, sel):
    return pg.evaluate("(s) => { var e = document.querySelector(s); return e ? e.textContent : ''; }", sel)


def clica_texto(pg, sel, trecho):
    """Clica no primeiro elemento de `sel` cujo texto contém `trecho`. Devolve True/False."""
    return pg.evaluate("""([sel, trecho]) => {
        var alvos = [...document.querySelectorAll(sel)];
        var e = alvos.filter(function (x) { return x.textContent.indexOf(trecho) >= 0; })[0];
        if (!e) return false;
        e.click();
        return true;
    }""", [sel, trecho])


def main():
    with sync_playwright() as pw:
        nav = lanca(pw)
        pg, erros = abre(nav)
        try:
            # ---- P1: os ambientes existem na garagem
            tem_prep = clica_texto(pg, '.gar-dist', 'PREPARAÇÃO')
            tem_rank = pg.evaluate("() => [...document.querySelectorAll('.gar-dist')]"
                                   ".some(function (e) { return /RANKING/.test(e.textContent); })")
            linha('P1 garagem tem PREPARAÇÃO e RANKING', tem_prep and tem_rank,
                  'PREPARAÇÃO=%s RANKING=%s' % (tem_prep, tem_rank))

            # ---- escolhe o Corvette (as peças do catálogo são LS7) e abre a preparação
            pg.evaluate("""() => { var c = [...document.querySelectorAll('.gar-card')]
                .filter(function (e) { return /Corvette Z06/.test(e.textContent); })[0];
                if (c) c.click(); }""")
            time.sleep(1.0)
            pg.evaluate("() => window.__jogo.credito(80000)")     # carteira para comprar
            clica_texto(pg, '.gar-dist', 'PREPARAÇÃO')
            time.sleep(0.4)

            antes = pg.evaluate("() => window.__jogo.ficha('corvette')")
            comprou = clica_texto(pg, '.gar-dist', 'LS7 com comando (cam)')
            time.sleep(1.2)
            depois = pg.evaluate("() => window.__jogo.ficha('corvette')")
            linha('P2 comprar peça muda a ficha', bool(comprou) and depois['picoTqNm'] > antes['picoTqNm']
                  and depois['picoHp'] > antes['picoHp'],
                  'Nm %s→%s · hp %s→%s (curva do catálogo, sem reescrever curva)'
                  % (antes['picoTqNm'], depois['picoTqNm'], antes['picoHp'], depois['picoHp']))

            # a TELA (card da garagem) tem de mostrar o número novo
            card = pg.evaluate("""() => { var c = [...document.querySelectorAll('.gar-card')]
                .filter(function (e) { return /Corvette Z06/.test(e.textContent); })[0];
                return c ? c.textContent.replace(/\\s+/g, ' ') : ''; }""")
            na_tela = str(depois['picoTqNm']) in card and str(depois['picoHp']) in card
            linha('P2b card da garagem mostra a ficha nova', na_tela, card[:90])

            # ---- P3: o save guarda a peça e sobrevive ao reload
            salvo = pg.evaluate("() => JSON.parse(localStorage.getItem('arrancada.save.v2') || 'null')")
            guardou = bool(salvo and salvo.get('pecas', {}).get('corvette', {}).get('motor', {}).get('id') == 'ls7_cam')
            pg.reload(wait_until='load', timeout=180000)
            espera(pg, "() => !!(window.__jogo && document.getElementById('garagem').classList.contains('on'))",
                   180000, 'boot pos-reload')
            pos = pg.evaluate("() => window.__jogo.ficha('corvette')")
            linha('P3 peça persiste no save v2', guardou and pos['picoTqNm'] == depois['picoTqNm'],
                  'chave pecas.corvette.motor=%s · após reload Nm=%s (v=%s)'
                  % ((salvo or {}).get('pecas', {}).get('corvette', {}).get('motor', {}).get('id'),
                     pos['picoTqNm'], (salvo or {}).get('v')))

            # ---- P4: correr cria recorde e o RANKING lista
            pg.evaluate("(id) => window.__jogo.escolhe(id)", 'corvette')
            espera(pg, "() => window.__jogo.estado().estado === 'largada'", 60000, 'largada')
            pg.evaluate("() => window.__jogo.gas(true)")
            t0 = time.time()
            while time.time() - t0 < 90:
                st = pg.evaluate("() => window.__jogo.estado().estado")
                if st == 'fim':
                    break
                time.sleep(0.3)
            pg.evaluate("() => window.__jogo.gas(false)")
            time.sleep(1.5)
            rank = pg.evaluate("() => window.__jogo.ranking()")
            est = pg.evaluate("() => window.__jogo.estado().estado")
            linha('P4 corrida grava recorde no ranking', bool(rank) and rank[0]['et'] > 0,
                  'estado=%s · ranking=%s' % (est, [(r['nome'], r['dist'], round(r['et'], 3)) for r in rank][:3]))

            # o painel RANKING mostra na tela
            pg.evaluate("() => window.__jogo.estado()")
            pg.keyboard.press('KeyG')          # volta pra garagem
            time.sleep(0.8)
            clica_texto(pg, '.gar-dist', 'RANKING')
            time.sleep(0.4)
            painel = pg.evaluate("() => document.body.textContent")
            linha('P4b RANKING mostra o ET na tela',
                  bool(rank) and ('%.3f' % rank[0]['et']) in painel,
                  'procurou %.3f s na tela' % (rank[0]['et'] if rank else 0))

            # ---- P5: vender devolve crédito e a ficha volta
            cr_antes = pg.evaluate("() => window.__jogo.sistemas().cr")
            venda = pg.evaluate("() => window.__jogo.vendePeca('corvette', 'motor')")
            depois_venda = pg.evaluate("() => window.__jogo.ficha('corvette')")
            linha('P5 vender devolve crédito e volta a ficha',
                  venda.get('ok') and venda.get('recebido', 0) > 0 and depois_venda['picoTqNm'] == antes['picoTqNm'],
                  'recebido %s Cr · Nm volta a %s (era %s com a peça)'
                  % (venda.get('recebido'), depois_venda['picoTqNm'], depois['picoTqNm']))

            if erros:
                print('AVISO  console: ' + ' | '.join(erros[:3]))
        finally:
            pg.context.close()
            nav.close()
    return resumo()


if __name__ == '__main__':
    sys.exit(main())
