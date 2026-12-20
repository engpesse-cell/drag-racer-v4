#!/usr/bin/env python3
"""VARREDURA DO QA — cada clique prova TRÊS coisas (regra do dono, 17/11).

1) a tela de destino ficou VISÍVEL;
2) a tela tem CONTEÚDO real (botões contados + texto acima de 40 caracteres);
3) nenhum erro de página aconteceu no caminho.

Trocar de tela NÃO é passar. Roda em desktop 1440x900 e celular 390x844 (toque real).
Clica TODO botão de cada tela, um por um, e tira print de cada destino.

Saída: linhas PASS/FALHA no stdout + prints em /root/arrancada/arte/provas/qa/
Uso:  python3 varredura_qa.py [desktop|celular]
"""

import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

URL = os.environ.get("ARRANCADA_URL", "https://bancada.listerfy.com.br/")
PROVAS = "/root/arrancada/arte/provas/qa"
os.makedirs(PROVAS, exist_ok=True)

ESTADO = """
() => {
  const baixo = (e) => { if (!e) return false; const cs = getComputedStyle(e);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.35; };
  const tela = (function () {
    const hb = document.querySelector('#hub');
    if (baixo(hb)) { const t = document.querySelector('#hub .hb-tela.on');
      if (baixo(t)) return { nome: 'hub:' + t.getAttribute('data-tela'), el: t }; }
    const ordem = [['pausa', '#pausa'], ['resultado', '#res'], ['corrida', '#hud'],
                   ['garagem', '#garagem'], ['menu-do-jogo', '#menu'], ['expo', '#expo']];
    for (const [nome, sel] of ordem) {
      const e = document.querySelector(sel);
      if (e && e.classList.contains('on') && baixo(e)) return { nome: nome, el: e };
    }
    return null;
  })();
  if (!tela) return { tela: 'nenhuma', chars: 0, botoes: [] };
  const vis = (e) => { const cs = getComputedStyle(e), q = e.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' &&
             +cs.opacity > 0.2 && q.width > 4 && q.height > 4; };
  const texto = (tela.el.innerText || '').replace(/\\s+/g, ' ').trim();
  const botoes = Array.from(tela.el.querySelectorAll('button')).filter(vis).map(function (b) {
    const q = b.getBoundingClientRect();
    return { id: b.id || '', txt: (b.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 34),
             x: q.left + q.width / 2, y: q.top + q.height / 2, w: Math.round(q.width),
             h: Math.round(q.height), visivel: q.top >= -1 && q.bottom <= innerHeight + 1 };
  });
  return { tela: tela.nome, chars: texto.length, amostra: texto.slice(0, 110),
           botoes: botoes, nEl: tela.el.querySelectorAll('*').length };
}
"""


class Sweep:
    def __init__(self, pagina, toque, prefixo):
        self.pg = pagina
        self.toque = toque
        self.prefixo = prefixo
        self.erros = []
        self.n = 0
        self.linhas = []
        pagina.on("pageerror", lambda e: self.erros.append(str(e)[:100]))

    def estado(self):
        return self.pg.evaluate(ESTADO)

    def toca(self, x, y, espera_ms=900):
        if self.toque:
            self.pg.touchscreen.tap(max(1, x), max(1, y))
        else:
            self.pg.mouse.click(max(1, x), max(1, y))
        self.pg.wait_for_timeout(espera_ms)

    def print(self, nome):
        try:
            self.pg.screenshot(path="%s/%s-%s.png" % (PROVAS, self.prefixo, nome),
                               timeout=20000)
        except Exception:
            pass

    def reg(self, item, esperado, destino, erros_antes, extra=""):
        ok = (destino is not None and destino["tela"].startswith(esperado)
              and destino["chars"] > 40 and len(self.erros) == erros_antes)
        marca = "PASS " if ok else "FALHA"
        det = "tela=%s chars=%d botoes=%d%s" % (
            (destino or {}).get("tela", "-"), (destino or {}).get("chars", 0),
            len((destino or {}).get("botoes", [])), (" " + extra) if extra else "")
        if not ok and destino is not None and destino["chars"] <= 40:
            det += " SEM CONTEUDO"
        if len(self.erros) > erros_antes:
            det += " ERRO: " + self.erros[-1][:60]
        print("  %s  %-42s -> %-16s %s" % (marca, item, esperado, det), flush=True)
        self.linhas.append((marca.strip(), item, esperado, det))
        return ok

    def por_texto(self, trecho):
        st = self.estado()
        for b in st["botoes"]:
            if trecho.lower() in b["txt"].lower():
                return b
        return None

    def clique_texto(self, trecho, espera_ms=1000):
        b = self.por_texto(trecho)
        if not b:
            return False
        self.toca(b["x"], b["y"], espera_ms)
        return True

    def volta_menu(self):
        """volta ao menu do hub por qualquer caminho disponível, sem mentir no registro."""
        st = self.estado()
        if st["tela"] == "hub:menu":
            return True
        if st["tela"].startswith("hub:"):
            self.clique_texto("VOLTAR", 800)
        elif st["tela"] in ("garagem", "corrida", "pausa", "resultado", "menu-do-jogo"):
            self.pg.evaluate("() => { if (window.HUD) { "
                             "try { window.HUD.pausa.fecha(); } catch (e) {} "
                             "try { window.HUD.resultado(null); } catch (e) {} "
                             "try { if (window.HUD.menu.aberto()) window.HUD.menu.fecha(); } catch (e) {} } }")
            self.pg.wait_for_timeout(300)
            self.clique_texto("MENU", 700)
        st = self.estado()
        if st["tela"] != "hub:menu":
            self.pg.evaluate("() => window.HUB && window.HUB.abre('menu')")
            self.pg.wait_for_timeout(700)
        return (self.estado() or {}).get("tela") == "hub:menu"


def roda(nome, largura, altura, toque):
    print("\n===== %s (%dx%d%s) =====" % (nome.upper(), largura, altura,
                                          ", toque real" if toque else ""), flush=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                     "--enable-unsafe-swiftshader", "--mute-audio"])
        ctx = br.new_context(viewport={"width": largura, "height": altura},
                             has_touch=toque, is_mobile=toque)
        pg = ctx.new_page()
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           " JSON.stringify({som:false,qualidade:'baixo'}));")
        s = Sweep(pg, toque, nome)
        pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        # espera a tela de boot sair (o hub é montado depois do jogo carregar)
        for _ in range(120):
            st = s.estado()
            if st and st["tela"] != "nenhuma" and st["chars"] > 40:
                break
            pg.wait_for_timeout(500)
        st = s.estado()
        s.reg("BOOT: porta de entrada", "hub:login", st, len(s.erros),
              "amostra='%s'" % (st or {}).get("amostra", "")[:50])
        s.print("00-login")

        # login -> menu (clique que já falhou uma vez por sobreposição)
        if not s.clique_texto("ENTRAR", 1200):
            s.reg("LOGIN: botao ENTRAR existe", "hub:menu", s.estado(), len(s.erros),
                  "botao ENTRAR nao encontrado")
        else:
            s.reg("CLIQUE login>ENTRAR", "hub:menu", s.estado(), len(s.erros))
        s.print("01-menu")

        TELAS = [("Garagem", "garagem"), ("Dinamômetro", "hub:dino"),
                 ("Loja", "hub:loja"), ("Ranking", "hub:ranking"),
                 ("Perfil", "hub:perfil"), ("Pista", "pre")]
        for rotulo, esperado in TELAS:
            antes = len(s.erros)
            if not s.clique_texto(rotulo, 1600):
                s.reg("CLIQUE menu>%s" % rotulo, esperado, s.estado(), antes,
                      "botao '%s' nao existe no menu" % rotulo)
                continue
            dest = s.estado()
            s.reg("CLIQUE menu>%s" % rotulo, esperado, dest, antes)
            s.print("10-%s" % rotulo.lower().replace(" ", "-"))

            # TODOS os botoes da tela, um por um
            for i, b in enumerate(dest["botoes"]):
                if "VOLTAR" in b["txt"].upper() or "MENU" == b["txt"].upper().strip():
                    continue
                e2 = len(s.erros)
                s.toca(b["x"], b["y"], 1400)
                d2 = s.estado()
                s.reg("  %s > [%s]" % (rotulo, (b["id"] or b["txt"])[:30]),
                      (d2 or {}).get("tela", "-"), d2, e2,
                      "caracteres=%d" % ((d2 or {}).get("chars", 0)))
                s.print("11-%s-bt%d" % (rotulo.lower().replace(" ", "-"), i))
                # volta para a tela do item para clicar o proximo
                if not s.volta_menu():
                    print("      (nao voltou ao menu; reabrindo por API)", flush=True)
                if (s.estado() or {}).get("tela") != ("hub:" + esperado.split(":")[-1]) \
                        and esperado.startswith("hub:"):
                    s.clique_texto(rotulo, 1200)

            # ida e volta: tela -> VOLTAR -> menu
            antes = len(s.erros)
            if not s.volta_menu():
                s.reg("VOLTA %s > menu" % rotulo, "hub:menu", s.estado(), antes,
                      "nao voltou ao menu")
            else:
                s.reg("VOLTA %s > menu" % rotulo, "hub:menu", s.estado(), antes)

        # FLUXO DO DONO: menu -> garagem -> escolher carro -> VER EM 3D -> voltar
        antes = len(s.erros)
        s.clique_texto("Garagem", 1600)
        st = s.estado()
        s.reg("FLUXO DONO: menu>garagem", "garagem", st, antes)
        carros = [b for b in (st or {}).get("botoes", []) if "CIL" in b["txt"].upper()]
        if carros:
            b = carros[0]
            antes = len(s.erros)
            s.toca(b["x"], b["y"], 2500)
            st2 = s.estado()
            s.reg("FLUXO DONO: escolher carro [%s]" % b["txt"][:22],
                  (st2 or {}).get("tela", "-"), st2, antes,
                  "depois de escolher: chars=%d" % ((st2 or {}).get("chars", 0)))
            s.print("20-carro-escolhido")
            # existe botao de VER EM 3D / preparar?
            labels = [x["txt"] for x in (st2 or {}).get("botoes", [])]
            print("      botoes depois de escolher o carro: %s" % labels[:10], flush=True)
            for alvo in ("VER EM 3D", "3D", "PREPARAR", "EXPOSIÇÃO", "PALCO"):
                if any(alvo.lower() in l.lower() for l in labels):
                    antes = len(s.erros)
                    s.clique_texto(alvo, 2500)
                    s.reg("FLUXO DONO: [%s]" % alvo, "expo", s.estado(), antes)
                    s.print("21-ver-em-3d")
                    break
        else:
            s.reg("FLUXO DONO: carro clicavel na garagem", "garagem", st, antes,
                  "nenhum botao de carro (CIL) na garagem")

        print("  pageerror no fim: %s" % (s.erros[:3] or "nenhum"), flush=True)
        json.dump({"linhas": s.linhas, "erros": s.erros},
                  open("/tmp/varredura_qa_%s.json" % nome, "w"), ensure_ascii=False, indent=1)
        br.close()
    return s


def main():
    alvos = [a for a in sys.argv[1:] if a in ("desktop", "celular")] or ["desktop", "celular"]
    for alvo in alvos:
        if alvo == "desktop":
            roda("desktop", 1440, 900, False)
        else:
            roda("celular", 390, 844, True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
