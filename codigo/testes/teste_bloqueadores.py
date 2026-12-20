#!/usr/bin/env python3
"""Testes dos 3 bloqueadores abertos no `jogo.js` — ESTEIRA, linha do QA.

Cada teste imprime UMA linha: PASS/FAIL + o numero medido. Um por bloqueador:

B1 `reacao` nao zera em `prepara()`
   `var reacao = null` (jogo.js:682) roda UMA vez, no load. `prepara()` (jogo.js:314)
   nao reseta. Logo, a 2a corrida nasce com a reacao da 1a e o medidor
   `if (reacao === null ...)` (jogo.js:669) nunca mais dispara: o HUD e o resultado
   passam a mostrar o tempo de reacao da corrida anterior, para sempre.

B2 gate de "armar" antes da arvore
   A arvore da pista (Pista.arvoreEstado, pista.js:766) tem os 3 estadios
   ('pre' -> 'ambar' -> 'verde'), mas o jogo so' a APAGA: a unica chamada e'
   `Pista.arvoreEstado('apagada')` (jogo.js:630). O 'ambar' e o 'verde' nunca chegam
   ao 3D — na pista a arvore de largada nao acende; so' o eco do HUD acende.
   Criterio: durante uma largada, Pista.arvoreEstado tem de receber 'ambar' e depois
   'verde' (o verde so' depois de armar).

B3 `cacheModelo` 0 usos
   `var cacheModelo = {}` (jogo.js:355) e' declarado e nunca lido nem escrito:
   `carregaCarros()` (jogo.js:360) chama Pista.montaCarro -> GLTFLoader.load do zero
   a cada corrida. Criterio: com o mesmo carro/rival, cada .glb e' baixado UMA vez
   em duas corridas — e o carro continua montando (pronto=true, grupo com filhos).

Uso:
    python3 teste_bloqueadores.py           # os tres
    python3 teste_bloqueadores.py B1 B3     # so' os escolhidos
"""

import os
import sys
import time
from collections import Counter

from qa_base import abre, carro_do_dono, espera, lanca, linha, resumo
from playwright.sync_api import sync_playwright

ALVOS = sys.argv[1:] or ["B1", "B2", "B3"]


# ------------------------------------------------------------------ B1
def b1(pg):
    """reacao tem de nascer null em toda largada."""
    carro = carro_do_dono(pg)
    pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 40000, "1o verde")
    pg.keyboard.down("Space")
    try:
        espera(pg, "() => window.__jogo.estado().reacao !== null", 25000, "reacao da 1a corrida")
    finally:
        pg.keyboard.up("Space")
    r1 = pg.evaluate("() => window.__jogo.estado().reacao")

    # segunda largada: exatamente o que o card da garagem e o R fazem
    pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
    time.sleep(0.1)
    st = pg.evaluate("""() => { const e = window.__jogo.estado();
        return { estado: e.estado, reacao: e.reacao, t: e.arvore.t }; }""")

    if r1 is None:
        return linha("B1 reacao zera no prepara()", False,
                     "inconclusivo: a 1a corrida nao mediu reacao (v nunca passou de 0,6 m/s)")

    ok = st["reacao"] is None
    det = ("2a largada nasceu com reacao = %.3f s (esperado null); estado=%s arvore.t=%.2f"
           % (st["reacao"], st["estado"], st["t"])) if not ok else \
          "1a mediu %.3f s, 2a nasceu null (estado=%s)" % (r1, st["estado"])
    return linha("B1 reacao zera no prepara()", ok, det)


# ------------------------------------------------------------------ B2
def b2(pg):
    """A arvore 3D da pista tem de ser armada ('ambar') e depois abrir o 'verde'."""
    pg.evaluate("""() => {
        window.__arv = [];
        if (window.__arvInstalada) return;
        window.__arvInstalada = true;
        var orig = window.Pista.arvoreEstado;
        window.Pista.arvoreEstado = function (fase, t) {
            window.__arv.push([fase, (t === undefined ? null : +t)]);
            return orig.apply(this, arguments);
        };
    }""")
    carro = carro_do_dono(pg)
    pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
    espera(pg, "() => window.__jogo.estado().estado === 'corrida'", 40000, "verde da largada")
    time.sleep(2.6)   # 2 s depois do verde o jogo apaga a arvore: pega tambem esse estadio

    st = pg.evaluate("""() => { const e = window.__jogo.estado();
        return { hud: e.arvore.log, chamadas: window.__arv, fase: e.arvore.fase }; }""")
    chamadas = [c[0] for c in st["chamadas"]]
    hud = [c[1] for c in st["hud"]]

    ok = "ambar" in chamadas and "verde" in chamadas and \
        chamadas.index("ambar") < chamadas.index("verde")
    if ok:
        det = "3D recebeu %s; HUD fez %s" % (chamadas, hud)
    else:
        det = ("Pista.arvoreEstado recebeu %s (sem 'ambar'/'verde'); HUD fez %s — "
               "a arvore da pista nunca arma nem abre" % (chamadas, hud))
    return linha("B2 gate de armar antes da arvore", ok, det)


# ------------------------------------------------------------------ B3
def b3(pg):
    """Mesmo carro e mesmo rival: cada .glb baixa uma vez, e o carro monta."""
    pedidos, falhou, respostas = [], [], []
    pg.on("request", lambda r: pedidos.append(r.url.split("?")[0])
          if r.url.split("?")[0].endswith(".glb") else None)
    pg.on("requestfailed", lambda r: falhou.append(r.url.split("/")[-1]))
    pg.on("response", lambda r: respostas.append([r.url.split("/")[-1], r.status])
          if r.url.split("?")[0].endswith(".glb") else None)
    pg.evaluate("""() => {
        window.__monta = [];
        var orig = window.Pista.montaCarro;
        window.Pista.montaCarro = function (scene, url, o) {
            var info = orig.apply(this, arguments);
            window.__monta.push(info);
            return info;
        };
    }""")
    carro = carro_do_dono(pg)
    for _ in range(2):
        pg.evaluate("(id) => window.__jogo.escolhe(id)", carro)
        espera(pg, "() => window.__jogo.estado().estado === 'largada'", 30000, "largada")
        # MEDIDO (16/11): o GLB real (ferrari 1,68 MB) leva mais que um sleep fixo de 3,5 s
        # para parsear em render de software — e o criterio do B3 e' "o carro MONTA", nao
        # "monta em 3,5 s". Espera o proprio montaCarro ficar pronto (teto 30 s).
        try:
            espera(pg, "() => (window.__monta || []).length > 0 && window.__monta.slice(-2)"
                       ".every(function (i) { return i.pronto; })", 30000, "GLB montado")
        except RuntimeError:
            time.sleep(1.0)   # deixa medir a falha com o estado real, nao estourar o teste

    cont = Counter(os.path.basename(u) for u in pedidos)
    monta = pg.evaluate("() => window.__monta.map(function (i) { return i.pronto ? i.grupo.children.length : -1; })")
    ok = bool(cont) and all(n == 1 for n in cont.values()) and \
        bool(monta) and all(n >= 1 for n in monta) and not falhou

    det = "baixados: %s; respostas: %s; montaCarro: %s; falhas: %s" % (
        dict(cont), respostas, monta, falhou or "nenhuma")
    return linha("B3 cacheModelo (um download por modelo)", ok, det)


# ------------------------------------------------------------------ main
def main():
    with sync_playwright() as pw:
        nav = lanca(pw)
        for nome, fn in (("B1", b1), ("B2", b2), ("B3", b3)):
            if nome not in ALVOS:
                continue
            pg, _ = abre(nav)
            try:
                fn(pg)
            except Exception as e:
                linha(nome + " erro", False, "%s: %s" % (type(e).__name__, e))
            finally:
                pg.context.close()
        nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
