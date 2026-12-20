#!/usr/bin/env python3
"""ESTADOS COM PROVA DE TELA: carregando, erro fatal, sem audio, offline.

"Existe no código" (grep) é metade do portão; aqui cada estado é FORÇADO na bancada
e lido na tela:

1. CARREGANDO — atrasa carros.json 2,5 s e lê a tela de boot; mede ms até a garagem.
2. ERRO FATAL — aborta curvas.json: o jogo tem de mostrar o MOTIVO no boot (`.boot-err`),
   não ficar mudo nem abrir a garagem.
3. SEM AUDIO — AudioContext que lança erro: a linha discreta `#arrancada-status` tem de
   dizer "som indisponível: <motivo>" e o diag tem de registrar `som:ligaAudio`.
4. OFFLINE — `set_offline(True)`: a linha tem de dizer "sem conexão" e o jogo continua.

Uso: python3 teste_estados.py
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from qa_base import espera, lanca, linha, resumo  # noqa: E402

BASE = os.environ.get("ARRANCADA_QA_BASE",
                      "http://127.0.0.1:8932/_qa_pub/index_lab.html")

SEM_AUDIO = """
(() => {
  function Quebra() { throw new Error('AudioContext indisponivel (QA: sem placa de som)'); }
  try { Object.defineProperty(window, 'AudioContext', {get: Quebra, configurable: true}); } catch (e) {}
  try { Object.defineProperty(window, 'webkitAudioContext', {get: Quebra, configurable: true}); } catch (e) {}
})();
"""


def pagina(nav, cfg_som=False, sem_audio=False, init=None):
    c = nav.new_context(viewport={"width": 1440, "height": 900})
    pg = c.new_page()
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                       " JSON.stringify({som:%s,qualidade:'baixo'}));"
                       % ("true" if cfg_som else "false"))
    if sem_audio:
        pg.add_init_script(SEM_AUDIO)
    if init:
        pg.add_init_script(init)
    return c, pg


def carregando(nav):
    c, pg = pagina(nav)
    # segura o carros.json por 2,5 s: a tela de boot tem de aparecer e dizer algo
    pg.route("**/carros.json*", lambda route: (time.sleep(2.5), route.continue_()))
    t0 = time.time()
    pg.goto(BASE, wait_until="commit", timeout=120000)
    viu_boot, txt = False, ""
    while time.time() - t0 < 3.0:
        try:
            est = pg.evaluate("""() => { const b = document.getElementById('carregando');
                if (!b) return null;
                const cs = getComputedStyle(b);
                return { op: +cs.opacity, txt: b.textContent.trim().slice(0, 40),
                         garagem: document.getElementById('garagem').classList.contains('on') }; }""")
            if est and est["op"] > 0.5 and not est["garagem"]:
                viu_boot, txt = True, est["txt"]
                break
        except Exception:
            pass
        time.sleep(0.15)
    linha("CARREGANDO mostra a tela de boot enquanto carrega", viu_boot,
          "opacity>0.5 em %d ms; texto='%s'" % ((time.time() - t0) * 1000, txt))

    espera(pg, "() => document.getElementById('garagem').classList.contains('on')",
           120000, "garagem")
    t1 = time.time()
    fim = pg.evaluate("""() => { const b = document.getElementById('carregando');
        return { op: +getComputedStyle(b).opacity, some: b.classList.contains('some') }; }""")
    linha("CARREGANDO sai da frente quando a garagem abre", fim["some"] and fim["op"] < 0.1,
          "some=%s opacity=%s" % (fim["some"], fim["op"]))
    print("      tempo ate a primeira tela util (garagem): %d ms" % ((t1 - t0) * 1000),
          flush=True)
    c.close()


def erro_fatal(nav):
    c, pg = pagina(nav)
    pg.route("**/curvas.json*", lambda route: route.abort())
    pg.goto(BASE, wait_until="load", timeout=120000)
    time.sleep(4)
    est = pg.evaluate("""() => { const b = document.getElementById('carregando');
        const err = b ? b.querySelector('.boot-err') : null;
        return { boot: !!b, op: b ? +getComputedStyle(b).opacity : -1,
                 erro: err ? err.textContent.trim() : '',
                 garagem: document.getElementById('garagem').classList.contains('on'),
                 diag: (window.ARQ_DIAG ? window.ARQ_DIAG.falhas() : []),
                 ultimoErro: window.__jogo ? null : (window.__ultimoErro || null) }; }""")
    ok = bool(est["erro"]) and len(est["erro"]) > 15 and not est["garagem"] and est["op"] > 0.5
    linha("ERRO FATAL do boot mostra o MOTIVO na tela (curvas.json abortado)", ok,
          "boot visivel=%s (op %s) · motivo='%s' · garagem abriu=%s" % (
              est["boot"], est["op"], est["erro"][:80], est["garagem"]))
    c.close()


def sem_audio(nav):
    c, pg = pagina(nav, cfg_som=True, sem_audio=True)
    pg.goto(BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    pg.evaluate("() => { if (window.HUD.menu.aberto()) window.HUD.menu.fecha(); }")
    # com som LIGADO no config, a primeira corrida tenta ligar o audio
    pg.evaluate("""() => { const cs = Array.from(document.querySelectorAll('#garagem .gar-card'));
        cs[Math.max(0, cs.findIndex(function (c) { return /22B/.test(c.textContent); }))].click(); }""")
    linha_status, diag = "", []
    for _ in range(120):
        s = pg.evaluate("""() => { const e = document.getElementById('arrancada-status');
            return { txt: e ? e.textContent.trim() : '',
                     on: e ? e.className.indexOf('on') >= 0 : false,
                     alerta: e ? e.className.indexOf('alerta') >= 0 : false,
                     diag: window.ARQ_DIAG ? window.ARQ_DIAG.falhas() : [] }; }""")
        diag = s["diag"]
        if s["txt"]:
            linha_status = s["txt"]
            break
        time.sleep(0.1)
    ok = "som" in linha_status.lower() and ("indispon" in linha_status.lower()
                                            or "sem" in linha_status.lower())
    linha("SEM AUDIO avisa na linha discreta (#arrancada-status)", ok,
          "texto='%s' · diag=%s" % (linha_status[:80], [d.get("onde") for d in diag][:3]))
    linha("SEM AUDIO registra motivo no diag.js", any(
        d.get("onde") and "som" in d.get("onde") and d.get("motivo") for d in diag),
          "registros=%d" % len(diag))
    c.close()


def offline(nav):
    c, pg = pagina(nav)
    pg.goto(BASE, wait_until="load", timeout=120000)
    espera(pg, "() => !!(window.__jogo && window.HUD)", 120000, "boot")
    c.set_offline(True)
    txt, alerta = "", False
    for _ in range(60):
        s = pg.evaluate("""() => { const e = document.getElementById('arrancada-status');
            return { txt: e ? e.textContent.trim() : '',
                     alerta: e ? e.className.indexOf('alerta') >= 0 : false }; }""")
        txt, alerta = s["txt"], s["alerta"]
        if txt:
            break
        time.sleep(0.1)
    linha("OFFLINE avisa na tela e o jogo continua", "conex" in txt.lower(),
          "texto='%s' (alerta=%s) · estado do jogo=%s" % (
              txt[:70], alerta, pg.evaluate("() => window.__jogo.estado().estado")))
    c.set_offline(False)
    voltou = ""
    for _ in range(60):
        s = pg.evaluate("""() => { const e = document.getElementById('arrancada-status');
            return e ? e.textContent.trim() : ''; }""")
        voltou = s
        if not s:
            break
        time.sleep(0.1)
    linha("OFFLINE: aviso sai quando a conexao volta", not voltou, "texto='%s'" % voltou[:40])
    c.close()


def main():
    with __import__("playwright.sync_api", fromlist=["sync_playwright"]).sync_playwright() as pw:
        nav = lanca(pw)
        try:
            for nome, fn in (("CARREGANDO", carregando), ("ERRO", erro_fatal),
                             ("SEM AUDIO", sem_audio), ("OFFLINE", offline)):
                try:
                    fn(nav)
                except Exception as e:
                    linha("ESTADO %s abortou" % nome, False, "%s: %s" % (type(e).__name__, e))
        finally:
            nav.close()
    return resumo()


if __name__ == "__main__":
    sys.exit(main())
