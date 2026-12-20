#!/usr/bin/env python3
"""foto_pista.py — foto da cena de corrida com o carro leve em cena (prova visual).

Abre o build no ar, entra, vai na garagem e clica no cartão do carro (caminho do usuário).
Espera a cena da pista (>50k triângulos) e salva o quadro.
"""
import sys

URL = "https://bancada.listerfy.com.br/"
CARRO = sys.argv[1] if len(sys.argv) > 1 else "Corvette Z06"
SAIDA = sys.argv[2] if len(sys.argv) > 2 else "/root/arrancada/fotos/pista.png"


def main():
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                    "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": 1280, "height": 800})
        pg.goto(URL, wait_until="domcontentloaded", timeout=90000)
        pg.wait_for_timeout(1600)
        pg.click("#hub [data-tela='login'] .hb-bt", timeout=20000)
        pg.wait_for_timeout(700)
        # boota o 3D pelo hero (sem isso o clique no cartão abre o palco, não a pista)
        try:
            pg.click(".gp-palco", timeout=6000)
        except Exception:
            pass
        pg.wait_for_timeout(1500)
        pg.evaluate("""() => {
            const m = document.querySelector('#hub [data-tela="menu"]');
            [...m.querySelectorAll('.hb-bt')].find(x => /^Garagem/i.test(x.innerText)).click();
        }""")
        pg.wait_for_timeout(900)
        pg.evaluate("""(nome) => {
            const c = [...document.querySelectorAll('#garagem .gar-card')]
                       .find(x => x.innerText.includes(nome));
            c.click();
        }""", CARRO)
        tri = 0
        for _ in range(100):
            pg.wait_for_timeout(250)
            tri = pg.evaluate("() => window.__renderer ? window.__renderer.info.render.triangles : 0")
            if tri and tri > 50000:
                break
        pg.wait_for_timeout(1500)
        print("triangulos na cena:", tri,
              "· calls:", pg.evaluate("() => window.__renderer.info.render.calls"),
              "· estado:", pg.evaluate("() => { try { return window.Jogo.estado(); } catch(e){ return null; } }"))
        pg.screenshot(path=SAIDA)
        print("foto:", SAIDA)
        b.close()


if __name__ == "__main__":
    main()
