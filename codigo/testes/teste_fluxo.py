#!/usr/bin/env python3
"""Teste de fluxo da INTERFACE da ARRANCADA (menu -> garagem -> corrida -> resultado -> garagem).

Roda no navegador de verdade, com a fisica de verdade. Nao simula estado: dirige o jogo
pelo teclado/API publica e le a tela.

Uso:
    python3 teste_fluxo.py            # fluxo completo, sem captura (rapido)
    python3 teste_fluxo.py --shots    # fluxo completo + capturas de tela
    python3 teste_fluxo.py --mobile   # mesma prova em viewport de celular
"""
import sys
import time

from playwright.sync_api import sync_playwright

import os

# 8931 = pagina real (render por software, lentissima neste container)
# 8933/_arrancada_lab = mesma pagina com renderer neutralizado: fluxo roda em tempo real
BASE = os.environ.get(
    "ARRANCADA_BASE", "http://127.0.0.1:8931/_arrancada_test/index.html"
)
SHOT = "/root/arrancada/testes/shots"
ARGV = sys.argv[1:]
MOBILE = "--mobile" in ARGV
SHOTS = "--shots" in ARGV
W, H = (390, 844) if MOBILE else (1280, 800)

falhas = []


def passo(nome, ok, detalhe=""):
    print(("PASS  " if ok else "FAIL  ") + nome + ("  — " + str(detalhe) if detalhe else ""))
    if not ok:
        falhas.append(nome)
    return ok


def shot(pg, nome):
    if not SHOTS:
        return
    t = time.time()
    pg.screenshot(path=f"{SHOT}/{('m-' if MOBILE else '')}{nome}.png", timeout=120000)
    print(f"      (captura {nome}.png em {time.time() - t:.0f}s)")


def clica(pg, sel, espera=0.15):
    """Clique de mouse de verdade, por coordenada (o layout anima e o clique por seletor
    do Playwright erra o alvo). Confere antes que o ponto acerta o elemento."""
    def mede():
        return pg.evaluate("""(s) => { const e = document.querySelector(s); if (!e) return null;
            const r = e.getBoundingClientRect();
            const alvo = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
            return { x: r.x + r.width/2, y: r.y + r.height/2, w: r.width, h: r.height,
                     dentro: !!alvo && (alvo === e || e.contains(alvo)) }; }""", sel)
    pg.evaluate("(s) => document.querySelector(s).scrollIntoView({block:'center'})", sel)
    time.sleep(0.1)
    b = mede()
    if not b:
        raise RuntimeError("elemento nao existe: " + sel)
    pg.mouse.move(b["x"], b["y"])      # hover pode deslocar o alvo: mede de novo
    time.sleep(0.1)
    b = mede()
    if not b["dentro"]:
        raise RuntimeError(f"clique cairia fora de {sel}")
    if b["w"] < 8 or b["h"] < 8:
        raise RuntimeError(f"alvo pequeno demais em {sel}: {b}")
    pg.mouse.click(b["x"], b["y"])
    time.sleep(espera)


def espera_ate(pg, js, timeout=30, desc=""):
    """Espera do lado Python. O polling interno do Playwright fica faminto nesta pagina
    (render em software consome a thread) — avaliar de fora e' confiavel."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.12)
    raise RuntimeError("timeout esperando " + (desc or js[:70]))

def main():
    with sync_playwright() as pw:
        nav = pw.chromium.launch(args=[
            "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            "--mute-audio", "--autoplay-policy=no-user-gesture-required",
        ])
        pg = nav.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        # render em software e' caro: qualidade baixa so para o teste rodar em tempo util
        pg.add_init_script(
            "localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
        erros = []
        pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: erros.append("pageerror: " + str(e)))

        pg.goto(BASE, wait_until="load", timeout=90000)
        espera_ate(pg, "() => window.HUD && window.HUD.el.raiz", timeout=60000)
        espera_ate(pg, "() => document.getElementById('garagem').classList.contains('on')",
                   timeout=90000, desc="boot da garagem")
        time.sleep(0.6)
        print("BANCADA:", "render neutralizado (fisica/jogo/HUD reais)" if pg.evaluate("() => window.__labSemRender === true") else "RENDER REAL")

        # ---------------------------------------------------------------- 1. MENU
        passo("1a menu inicial visivel no boot",
              pg.evaluate("() => document.getElementById('menu').classList.contains('on')"))
        passo("1b menu tem a identidade ARRANCADA",
              pg.evaluate("() => (document.querySelector('#menu .menu-t')||{}).textContent") == "ARRANCADA")
        passo("1c ENTRAR e' botao de verdade, visivel e grande o bastante",
              pg.evaluate("""() => { const b = document.getElementById('bt-entrar'), r = b.getBoundingClientRect();
                  return r.width > 120 && r.height >= 44 && getComputedStyle(b).visibility !== 'hidden'; }"""))
        passo("1d menu cobre a garagem (nao deixa clicar no que esta atras)",
              pg.evaluate("""() => { const m = document.getElementById('menu');
                  const r = m.getBoundingClientRect();
                  return r.width >= innerWidth - 1 && r.height >= innerHeight - 1; }"""))
        shot(pg, "1-menu")

        # ---------------------------------------------------------------- 2. GARAGEM
        clica(pg, "#bt-entrar")
        time.sleep(0.4)
        passo("2a ENTRAR fecha o menu",
              not pg.evaluate("() => document.getElementById('menu').classList.contains('on')"))
        n_cards = pg.evaluate("() => document.querySelectorAll('#garagem .gar-card').length")
        passo("2b garagem com os motores do catalogo", n_cards >= 8, f"{n_cards} carros")
        passo("2c garagem tem saida para o MENU",
              pg.evaluate("() => getComputedStyle(document.getElementById('bt-menu')).display !== 'none'"))
        shot(pg, "2-garagem")

        # ---------------------------------------------------------------- 3. CORRIDA
        clica(pg, "#garagem .gar-card")
        try:
            espera_ate(pg, "() => document.getElementById('hud').classList.contains('on')", timeout=20000)
        except Exception:
            print("      DIAGNOSTICO:", pg.evaluate("""() => ({
                estado: window.__jogo ? window.__jogo.estado().estado : 'sem jogo',
                hud: document.getElementById('hud').className,
                gar: document.getElementById('garagem').className,
                menu: document.getElementById('menu').className,
                carro: !!window.__jogo.estado().carro,
                erro: window.__jogo.estado().erro })"""))
            raise
        time.sleep(0.5)
        passo("3a corrida comeca (HUD ligado e garagem sai)", True)
        passo("3b botao de pausa existe e e' clicavel",
              pg.evaluate("""() => { const b = document.querySelector('.hud-pausa'), r = b.getBoundingClientRect();
                  return r.width >= 36 && getComputedStyle(b).pointerEvents === 'auto'; }"""))
        h = pg.evaluate("""() => ({ n: document.querySelector('.leit-linha.nitro .hud-barra').getBoundingClientRect().height,
                                   a: document.querySelector('.leit-linha.acc .hud-barra').getBoundingClientRect().height,
                                   ag: !!document.querySelector('.leit-agua').getBoundingClientRect().height })""")
        passo("3c hierarquia: nitro domina a barra do acelerador", h["n"] > h["a"] * 1.8, f'{h["n"]}px vs {h["a"]}px')
        passo("3d agua virou status (linha), nao barra solta", h["ag"])
        shot(pg, "3-hud-largada")

        # ---------------------------------------------------------------- 4. PAUSA CONGELA
        espera_ate(pg, "() => window.__jogo.estado().estado === 'corrida'", timeout=30000)
        pg.keyboard.down("Space")
        time.sleep(1.0)
        pg.keyboard.press("Escape")
        time.sleep(0.4)
        passo("4a ESC abre a pausa",
              pg.evaluate("() => document.getElementById('pausa').classList.contains('on')"))
        x1 = pg.evaluate("() => window.__jogo.estado().carro.x")
        time.sleep(1.2)
        x2 = pg.evaluate("() => window.__jogo.estado().carro.x")
        passo("4b pausa congela a fisica (carro parado de verdade)", abs(x2 - x1) < 0.01, f"x {x1} -> {x2}")
        passo("4c pausa e' informada pelo proprio HUD",
              pg.evaluate("() => window.HUD.pausa.congelado()") is True)
        shot(pg, "4-pausa")

        # ---------------------------------------------------------------- 5. CONFIGURACOES
        pr_antes = pg.evaluate("() => window.HUD.qualidadeAplicada()")
        clica(pg, "#cfg-qual button[data-q='alto']")
        time.sleep(0.4)
        pr_alto = pg.evaluate("() => window.HUD.qualidadeAplicada()")
        clica(pg, "#cfg-qual button[data-q='baixo']")
        time.sleep(0.4)
        pr_baixo = pg.evaluate("() => window.HUD.qualidadeAplicada()")
        passo("5a qualidade ALTO > BAIXO na resolucao de render", pr_alto > pr_baixo, f"{pr_alto} vs {pr_baixo}")
        passo("5b qualidade muda o buffer do canvas",
              pg.evaluate("() => document.getElementById('pista3d').width") < W * 0.9,
              pg.evaluate("() => document.getElementById('pista3d').width"))

        # o botao precisa REFLETIR o estado, nao so mudar o numero por dentro
        estados = []
        for q in ("alto", "medio", "baixo", "alto"):
            clica(pg, f"#cfg-qual button[data-q='{q}']", 0.3)
            estados.append(pg.evaluate("""() => { const b = document.querySelector('#cfg-qual button.on');
                return b ? b.getAttribute('data-q') : 'nenhum'; }"""))
        passo("5e botao de qualidade marca o estado escolhido", estados == ["alto", "medio", "baixo", "alto"], estados)

        som_antes = pg.evaluate("() => window.HUD.config.ler().som")
        clica(pg, "#cfg-som")
        time.sleep(0.2)
        som_depois = pg.evaluate("() => window.HUD.config.ler().som")
        passo("5c SOM desliga pelo botao", som_antes is False and som_depois is True)
        clica(pg, "#cfg-som")
        time.sleep(0.2)
        passo("5d escolha fica gravada (volta no proximo boot)",
              pg.evaluate("() => JSON.parse(localStorage.getItem('arrancada.cfg.v1')).som") is False)
        clica(pg, "#cfg-qual button[data-q='alto']")
        time.sleep(0.3)
        shot(pg, "5-config")

        # ---------------------------------------------------------------- 6. VOLTA DA PAUSA
        clica(pg, "#pausa-cont")
        time.sleep(0.8)
        x3 = pg.evaluate("() => window.__jogo.estado().carro.x")
        # o retomar e' provado por MOVIMENTO; a maquina deste container da engasgos de
        # segundos, entao a espera e' tolerante — o criterio (andar) nao afrouxa
        andou = False
        for _ in range(120):
            x4 = pg.evaluate("() => window.__jogo.estado().carro.x")
            if x4 > x3 + 0.5:
                andou = True
                break
            time.sleep(0.15)
        passo("6a CONTINUAR volta o jogo a andar", andou, f"x {x3:.2f} -> {x4:.2f}")

        # ---------------------------------------------------------------- 7. ATE A META
        for _ in range(1200):
            est = pg.evaluate("""() => { const e = window.__jogo.estado();
                return { estado: e.estado, rpm: e.carro && e.carro.rpm,
                         marcha: e.carro && e.carro.marcha, max: e.cfg && e.cfg.marchas.length,
                         red: e.cfg && e.cfg.redline }; }""")
            if est["estado"] != "corrida":
                break
            # troca no corte DO CARRO (o kohler corta em ~3.400 rpm: com o 6.900 fixo
            # ele nunca trocava e a corrida virava 1a marcha ate a meta)
            if est["rpm"] and est["max"] and est["marcha"] < est["max"] and est["red"] \
                    and est["rpm"] > est["red"] * 0.96:
                pg.evaluate(f"() => window.__jogo.marcha({est['marcha'] + 1})")
            time.sleep(0.05)
        pg.keyboard.up("Space")
        st = pg.evaluate("() => window.__jogo.estado()")
        # se a maquina engasgou, a corrida ainda pode estar em curso: espera fechar
        if st["estado"] != "fim":
            pg.keyboard.down("Space")
            for _ in range(400):
                st = pg.evaluate("() => window.__jogo.estado()")
                if st["estado"] == "fim":
                    break
                if st["carro"] and st["cfg"] and st["carro"]["marcha"] < st["cfg"]["marchas"] \
                        and st["carro"]["rpm"] > st["cfg"]["redline"] * 0.96:
                    pg.evaluate(f"() => window.__jogo.marcha({st['carro']['marcha'] + 1})")
                time.sleep(0.05)
            pg.keyboard.up("Space")
        passo("7a cruzou a meta", st["estado"] == "fim", st["estado"] + " · x " + str(round(st["carro"]["x"])) if st["carro"] else st["estado"])

        # ---------------------------------------------------------------- 8. RESULTADO
        espera_ate(pg, "() => document.getElementById('res').classList.contains('on')", timeout=20000)
        time.sleep(2.8)   # o jogo mede o tempo do rival 2,2 s depois da chegada
        r = pg.evaluate("""() => ({
            ver: document.getElementById('res-ver').textContent.trim(),
            et: document.getElementById('res-et').textContent.trim(),
            etr: document.getElementById('res-etr').textContent.trim(),
            trap: document.getElementById('res-trap').textContent.trim(),
            reac: document.getElementById('res-reac').textContent.trim(),
            dif: document.getElementById('res-dif').textContent.trim(),
            bt1: !!document.getElementById('res-denovo'),
            bt2: !!document.getElementById('res-garagem'),
            etNum: window.__jogo.estado().resultado && window.__jogo.estado().resultado.et
        })""")
        passo("8a tela de resultado abriu", True)
        passo("8b mostra o SEU ET", len(r["et"]) > 5 and "." in r["et"], r["et"])
        passo("8c mostra o ET do rival medido", r["etr"] != "…" and len(r["etr"]) > 5, r["etr"])
        passo("8d mostra a velocidade final", "km/h" in r["trap"], r["trap"])
        passo("8e declara quem ganhou", r["ver"] in ("VITÓRIA", "DERROTA", "EMPATE"), r["ver"])
        passo("8f tem botao de correr de novo e de garagem", r["bt1"] and r["bt2"])
        passo("8g ET da tela == ET medido pela fisica",
              abs(float(r["et"]) - float(r["etNum"])) < 0.002, f'{r["et"]} vs {r["etNum"]}')
        shot(pg, "8-resultado")

        # ---------------------------------------------------------------- 9. VOLTA A GARAGEM
        clica(pg, "#res-garagem")
        time.sleep(0.7)
        passo("9a GARAGEM fecha o resultado",
              not pg.evaluate("() => document.getElementById('res').classList.contains('on')"))
        passo("9b garagem ativa de novo, HUD desligado",
              pg.evaluate("() => document.getElementById('garagem').classList.contains('on')") and
              not pg.evaluate("() => document.getElementById('hud').classList.contains('on')"))
        shot(pg, "9-garagem-volta")

        # ---------------------------------------------------------------- 10. SEM BECO SEM SAIDA
        clica(pg, "#garagem .gar-card")
        espera_ate(pg, "() => document.getElementById('hud').classList.contains('on')", timeout=30000)
        time.sleep(0.5)
        passo("10a segunda corrida comeca limpa",
              not pg.evaluate("() => document.getElementById('res').classList.contains('on')"))
        pg.keyboard.press("Escape")
        time.sleep(0.4)
        clica(pg, "#pausa-gar")
        time.sleep(0.6)
        passo("10b pausa -> GARAGEM (saida no meio da corrida)",
              pg.evaluate("() => document.getElementById('garagem').classList.contains('on')") and
              not pg.evaluate("() => window.HUD.pausa.aberta()"))
        passo("10c nenhuma tela ficou aberta por cima",
              pg.evaluate("""() => !document.getElementById('pausa').classList.contains('on')
                  && !document.getElementById('res').classList.contains('on')
                  && !document.getElementById('menu').classList.contains('on')"""))
        passo("10d o jogo nao ficou congelado depois de sair",
              pg.evaluate("() => window.HUD.pausa.congelado()") is False)

        # ---------------------------------------------------------------- 11. MENU DE VOLTA
        clica(pg, "#bt-menu")
        time.sleep(0.4)
        passo("11a MENU volta a abrir a partir da garagem",
              pg.evaluate("() => document.getElementById('menu').classList.contains('on')"))
        clica(pg, "#bt-entrar")
        time.sleep(0.3)
        passo("11b e volta a garagem",
              pg.evaluate("() => document.getElementById('garagem').classList.contains('on')") and
              not pg.evaluate("() => document.getElementById('menu').classList.contains('on')"))

        # ---------------------------------------------------------------- 12. PAUSA PELO BOTAO (celular)
        clica(pg, "#garagem .gar-card")
        espera_ate(pg, "() => document.getElementById('hud').classList.contains('on')", timeout=30000)
        time.sleep(0.5)
        clica(pg, ".hud-pausa")
        time.sleep(0.4)
        passo("12a botao de pausa na tela abre a pausa (sem teclado)",
              pg.evaluate("() => document.getElementById('pausa').classList.contains('on')"))
        clica(pg, "#pausa-cont")
        time.sleep(0.3)
        passo("12b CONTINUAR fecha e descongela",
              not pg.evaluate("() => window.HUD.pausa.aberta()") and
              pg.evaluate("() => window.HUD.pausa.congelado()") is False)
        pg.keyboard.press("Escape")
        time.sleep(0.2)
        clica(pg, "#pausa-gar")
        time.sleep(0.4)

        # ---------------------------------------------------------------- 13. ERROS
        graves = [e for e in erros if "Failed to load resource" not in e and "favicon" not in e]
        passo("13a sem erro de JavaScript no console", len(graves) == 0, " | ".join(graves[:3]))

        print("\nRESUMO: %d falha(s)" % len(falhas))
        if falhas:
            print("  - " + "\n  - ".join(falhas))
        nav.close()
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
