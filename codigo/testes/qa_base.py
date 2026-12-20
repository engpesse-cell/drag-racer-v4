#!/usr/bin/env python3
"""Base comum dos testes de QA da ARRANCADA (testes/teste_*.py importam daqui).

Duas coisas:
1. `prepara_bancada()` — copia o jogo ATUAL de /root/arrancada para
   /var/www/bancada/_qa_jogo (servida pelo servidor de bancada) e gera `index_lab.html`
   com o renderer neutralizado (lab_fluxo.py). Sem isso o teste mediria copia velha,
   e nesta VM o WebGL em software leva dezenas de segundos por quadro.
2. Helpers de prova: `abre()` (pagina pronta na garagem), `espera()` (polling do lado
   Python: o polling interno do Playwright passa fome nesta pagina), `linha()` (uma
   linha PASS/FAIL por portao) e `resumo()`.
"""

import os
import shutil
import sys
import time

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lab_fluxo  # noqa: E402

RAIZ = "/root/arrancada"
WWW = "/var/www/bancada"
LAB = os.path.join(WWW, "_qa_jogo")
BASE = os.environ.get("ARRANCADA_QA_BASE", "http://127.0.0.1:8932/_qa_jogo/index_lab.html")

falhas = []

ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--mute-audio", "--autoplay-policy=no-user-gesture-required",
]


def prepara_bancada():
    """Copia o jogo atual para a pasta servivel e gera a pagina de bancada."""
    os.makedirs(LAB, exist_ok=True)
    for nome in os.listdir(RAIZ):
        if nome.endswith((".js", ".json", ".html")):
            shutil.copy2(os.path.join(RAIZ, nome), os.path.join(LAB, nome))
    # UM CARRO = UM ARQUIVO: carros/<id>.js + carros/index.js (registro)
    origem_carros = os.path.join(RAIZ, "carros")
    if os.path.isdir(origem_carros):
        destino_carros = os.path.join(LAB, "carros")
        os.makedirs(destino_carros, exist_ok=True)
        for nome in os.listdir(origem_carros):
            if nome.endswith(".js"):
                shutil.copy2(os.path.join(origem_carros, nome), os.path.join(destino_carros, nome))
    # pecas/: a loja/preparacao (catalogos + instalar/precificar/vender)
    origem_pecas = os.path.join(RAIZ, "pecas")
    if os.path.isdir(origem_pecas):
        destino_pecas = os.path.join(LAB, "pecas")
        os.makedirs(destino_pecas, exist_ok=True)
        for nome in os.listdir(origem_pecas):
            if nome.endswith(".js"):
                shutil.copy2(os.path.join(origem_pecas, nome), os.path.join(destino_pecas, nome))
    lab_fluxo.gera(os.path.join(RAIZ, "index.html"), os.path.join(LAB, "index_lab.html"))
    lab_fluxo.ajusta_carregador(LAB)
    link = os.path.join(LAB, "models")
    if not os.path.exists(link):
        os.symlink(os.path.join(WWW, "models"), link)
    # a arte do hub (PNG grandes) mora em /arte/lote: symlink para a bancada medir a tela
    # como ela fica no ar (sem isso o fundo 404 e a medida não vale)
    linkarte = os.path.join(LAB, "arte")
    if not os.path.exists(linkarte):
        os.symlink(os.path.join(WWW, "arte"), linkarte)


def espera(pg, js, timeout=30, desc=""):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.1)
    raise RuntimeError("timeout esperando " + (desc or js[:70]))


def abre(nav, som=False):
    """Pagina nova, configurada, ja na garagem. Devolve (page, erros)."""
    ctx = nav.new_context(viewport={"width": 1280, "height": 800})
    pg = ctx.new_page()
    cfg = '{"som":%s,"qualidade":"baixo"}' % ("true" if som else "false")
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1', JSON.stringify(%s));" % cfg)
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.goto(BASE, wait_until="load", timeout=90000)
    espera(pg, """() => !!(window.__jogo && window.HUD
        && document.getElementById('garagem').classList.contains('on'))""",
           timeout=90000, desc="boot da garagem")
    return pg, erros


def navegador():
    return sync_playwright().start()


def lanca(pw):
    """Sobem o Chromium da bancada (sem GPU) e preparam a copia do jogo."""
    prepara_bancada()
    return pw.chromium.launch(args=ARGS)


def carro_do_dono(pg):
    return pg.evaluate("() => window.__jogo.catalogo().find(c => c.tem).id")


def linha(nome, ok, detalhe=""):
    print(("PASS  " if ok else "FAIL  ") + nome + ("  — " + str(detalhe) if detalhe else ""),
          flush=True)
    if not ok:
        falhas.append(nome)
    return ok


def inconclusivo(nome, detalhe=""):
    """Portao que ESTA bancada nao consegue medir (ex.: sem placa de audio). Nao vira
    falha: falha sem prova seria opiniao — e o relatorio diz o que falta medir e onde."""
    print("SKIP  " + nome + ("  — " + str(detalhe) if detalhe else ""), flush=True)
    return False


def resumo():
    print("\nRESUMO: %d falha(s)%s" % (len(falhas), (": " + ", ".join(falhas)) if falhas else ""))
    return 1 if falhas else 0
