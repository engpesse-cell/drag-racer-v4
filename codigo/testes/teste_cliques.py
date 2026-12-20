"""teste_cliques.py — teste COMPLETO de cliques do hub na página REAL.

Para cada tela: lê o que está no topo do ponto central do botão (elementFromPoint),
clica, e confere se a tela mudou. Se o topo não for o próprio botão, reporta QUEM
está interceptando — é o diagnóstico, não o sintoma.
"""
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/"
BLOQ = ["engine_sim.js", "motor_worker.js", ".glb", "som.js", "sfx.js",
        "three.min.js", "pista.js", "carros/", "pecas/", "particulas.js", "diag.js"]

LINHA = "-" * 70


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": 1440, "height": 900})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:120]))
        pg.route("**/*", lambda r: r.abort() if any(x in r.request.url for x in BLOQ) else r.continue_())
        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_timeout(5000)

        def visivel():
            return pg.evaluate("""() => {const t=[...document.querySelectorAll('.hb-tela')]
                .filter(x=>getComputedStyle(x).display!=='none'); return t.length ? t[0].dataset.tela : 'nenhuma';}""")

        def topo_do_botao(sel):
            return pg.evaluate("""(sel) => {
                const b = document.querySelector(sel);
                if (!b) return 'sem botao';
                const r = b.getBoundingClientRect();
                const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
                if (!el) return 'nada no ponto';
                const dentro = b.contains(el) || b === el;
                return (dentro ? 'OK ' : 'BLOQUEADO ') + el.tagName + '.' + (el.className || '');
            }""", sel)

        print(LINHA)
        print("TESTE DE CLIQUES —", URL)
        print(LINHA)
        print("tela inicial:", visivel())
        print("topo no ENTRAR:", topo_do_botao('.hb-tela[data-tela=login] .hb-bt'))
        pg.evaluate("""() => {const b=[...document.querySelectorAll('.hb-bt')].find(x=>/ENTRAR/i.test(x.textContent)); b&&b.click();}""")
        pg.wait_for_timeout(900)
        print("depois ENTRAR ->", visivel())

        alvos = [("Garagem", "menu"), ("Dinamômetro", "dino"), ("Loja & Preparação", "loja"),
                 ("Pista", "pre"), ("Ranking", "ranking"), ("Perfil", "perfil")]
        for nome, esperado in alvos:
            sel = f".hb-tela[data-tela=menu]"
            topo = topo_do_botao(sel + " .hb-bt")
            pg.evaluate("(n)=>{HUB.abre('menu');}", nome)
            pg.wait_for_timeout(250)
            pg.evaluate("""(n)=>{const t=document.querySelector('.hb-tela[data-tela=menu]');
                const b=[...t.querySelectorAll('.hb-bt')].find(x=>x.querySelector('b').textContent.trim()===n); b&&b.click();}""", nome)
            pg.wait_for_timeout(900)
            tela = visivel()
            marca = "OK" if (tela == esperado or (nome == "Garagem" and tela == "menu")) else "FALHOU"
            print(f"  {nome:20s} -> tela {tela:9s} {marca}   (topo: {topo})")

        # VOLTAR de cada tela
        for t in ["dino", "loja", "pre", "ranking", "perfil"]:
            pg.evaluate(f"HUB.abre('{t}')")
            pg.wait_for_timeout(300)
            pg.evaluate(f"""() => {{const t=document.querySelector('.hb-tela[data-tela={t}] .hb-voltar'); t&&t.click();}}""")
            pg.wait_for_timeout(700)
            print(f"  VOLTAR de {t:8s} -> {visivel()}")

        print("pageerror:", erros[:3] or "nenhum")
        b.close()


if __name__ == "__main__":
    main()
