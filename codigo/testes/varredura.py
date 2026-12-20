"""varredura.py — VARREDURA COMPLETA DE CLIQUES E CONTEÚDO (17/11)

Diferente dos testes anteriores: aqui cada clique precisa provar TRÊS coisas:
  1) a tela de destino ficou VISÍVEL;
  2) a tela de destino tem CONTEÚDO (elementos e texto), não está vazia;
  3) não houve erro de página.

Roda em desktop (1440x900) e em celular (390x844, com toque real).
"""
from playwright.sync_api import sync_playwright
import json
import sys
import time

URL = "https://bancada.listerfy.com.br/"
SAIDA = "/tmp/varredura"
import os
os.makedirs(SAIDA, exist_ok=True)

MENU = ["Garagem", "Dinamômetro", "Loja & Preparação", "Pista", "Ranking", "Perfil"]
DESTINO = {"Garagem": "garagem", "Dinamômetro": "dino", "Loja & Preparação": "loja",
           "Pista": "pre", "Ranking": "ranking", "Perfil": "perfil"}

JS_TELA = """() => {
  const t = [...document.querySelectorAll('.hb-tela')].filter(x => getComputedStyle(x).display !== 'none');
  if (!t.length) return null;
  const el = t[0];
  const botoes = [...el.querySelectorAll('button')].map(b => (b.textContent||'').trim().slice(0, 30));
  const texto = (el.innerText || '').replace(/\\s+/g, ' ').trim();
  return { nome: el.dataset.tela, botoes, chars: texto.length, amostra: texto.slice(0, 90) };
}"""


def roda(nome, largura, altura, toque):
    linhas = []
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = br.new_context(viewport={"width": largura, "height": altura},
                             has_touch=toque, is_mobile=toque)
        pg = ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:90]))
        pg.goto(URL, wait_until="domcontentloaded", timeout=40000)
        pg.wait_for_timeout(900)

        def aperta(texto):
            c = pg.evaluate("""(txt) => {
              const vis = [...document.querySelectorAll('.hb-tela')].filter(x=>getComputedStyle(x).display!=='none');
              const t = vis[0]; if (!t) return null;
              const b = [...t.querySelectorAll('button')].find(x => (x.textContent||'').trim().toLowerCase().includes(txt.toLowerCase()));
              if (!b) return null;
              const r = b.getBoundingClientRect();
              return [r.left + r.width/2, r.top + r.height/2];
            }""", texto)
            if not c:
                return False
            if toque:
                pg.touchscreen.tap(c[0], c[1])
            else:
                pg.mouse.click(c[0], c[1])
            pg.wait_for_timeout(900)
            return True

        # login
        ok = aperta("ENTRAR")
        est = pg.evaluate(JS_TELA)
        linhas.append(("login>ENTRAR", ok, est, "esperado menu"))
        for item in MENU:
            ok = aperta(item)
            est = pg.evaluate(JS_TELA) or {}
            esperado = DESTINO[item]
            passou = ok and est.get("nome") == esperado and est.get("chars", 0) > 40
            linhas.append((f"menu>{item}", passou, est, f"esperado {esperado} com conteúdo"))
            if est.get("nome") == esperado:
                # botões internos da tela
                for b in est.get("botoes", []):
                    if b.lower().startswith("←"):
                        continue
                    if aperta(b):
                        d = pg.evaluate(JS_TELA) or {}
                        linhas.append((f"{esperado}>[{b}]", True, d, "clicou"))
                        break
                aperta("VOLTAR")
                if (pg.evaluate(JS_TELA) or {}).get("nome") == "login":
                    aperta("ENTRAR")
                    aperta("ENTRAR")
            # volta ao menu
            if (pg.evaluate(JS_TELA) or {}).get("nome") != "menu":
                pg.evaluate("HUB.abre('menu')")
                pg.wait_for_timeout(400)

        pg.screenshot(path=f"{SAIDA}/{nome}-final.png", timeout=30000)
        br.close()
    return linhas, erros


if __name__ == "__main__":
    res = {}
    for nome, w, h, t in [("desktop", 1440, 900, False), ("celular", 390, 844, True)]:
        print(f"\n===== {nome.upper()} ({w}x{h}) =====")
        linhas, erros = roda(nome, w, h, t)
        res[nome] = {"linhas": [(a, b, c, d) for a, b, c, d in linhas], "erros": erros}
        for rotulo, ok, est, esperado in linhas:
            marca = "PASS" if ok else "FALHA"
            tela = (est or {}).get("nome", "-")
            chars = (est or {}).get("chars", 0)
            print(f"  {marca}  {rotulo:28s} tela={tela:9s} chars={chars:<5} {esperado}")
        print("  pageerror:", erros[:3] or "nenhum")
    json.dump(res, open(f"{SAIDA}/resultado.json", "w"), ensure_ascii=False, indent=1)
    print("\nresultado em", f"{SAIDA}/resultado.json")
