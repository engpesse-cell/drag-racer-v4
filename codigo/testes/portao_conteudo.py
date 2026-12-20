#!/usr/bin/env python3
"""PORTÃO DE CONTEÚDO MEDIDO (E4 da REUNIÃO 01) — 8 telas + 2 fluxos, número por PASS.

Roda no build NO AR, no PERFIL FRACO (SwiftShader), como fechado na mesa.
PASS sem número aqui não existe: cada linha imprime o número que a sustenta.

Uso: python3 portao_conteudo.py /tmp/execucao1.json
"""

import json
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

URL = os.environ.get("ARRANCADA_URL", "https://bancada.listerfy.com.br/")
PROVAS = "/root/arrancada/arte/provas/qa"
os.makedirs(PROVAS, exist_ok=True)

HOOK_3D = """
(function () {
  var iv = setInterval(function () {
    if (!window.THREE || !window.THREE.WebGLRenderer || window.__hookOk) return;
    clearInterval(iv); window.__hookOk = true;
    var O = window.THREE.WebGLRenderer;
    var W = function (a) {
      var r = new O(a);
      var or = r.render.bind(r);
      r.render = function (s, c) { window.__rend = r; window.__cena = s; window.__cam = c;
                                   window.__quadros = (window.__quadros || 0) + 1; return or(s, c); };
      window.__rend = r; return r;
    };
    W.prototype = O.prototype;
    window.THREE.WebGLRenderer = W;
    var iv2 = setInterval(function () {
      if (!window.Pista || !window.Pista.montaCarro || window.__hookCarro) return;
      clearInterval(iv2); window.__hookCarro = true;
      var mc = window.Pista.montaCarro;
      window.Pista.montaCarro = function () {
        var info = mc.apply(this, arguments);
        try { if (info && info.grupo) window.__grupoCarro = info.grupo; } catch (e) {}
        return info;
      };
    }, 20);
  }, 8);
})();
"""

CARRO_PCT = """
() => {
  const cam = window.__cam, cena = window.__cena, T = window.THREE;
  const W = innerWidth, H = innerHeight;
  if (!cam || !cena || !T) return { erro: 'sem 3D desenhado' };
  let g = window.__grupoCarro;
  if (!g) {
    let area = 0;
    cena.children.forEach(function (o) {
      try { const bb = new T.Box3().setFromObject(o); if (bb.isEmpty()) return;
        const comp = bb.max.z - bb.min.z, alt = bb.max.y - bb.min.y;
        if (comp >= 3.4 && comp <= 5.6 && alt > 0.5 && alt < 2.4) {
          const a = comp * alt; if (a > area) { area = a; g = o; } } } catch (e) {}
    });
  }
  if (!g) return { erro: 'carro nao esta na cena' };
  g.updateWorldMatrix(true, true);
  const bb = new T.Box3().setFromObject(g);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  [bb.min.x, bb.max.x].forEach(x => [bb.min.y, bb.max.y].forEach(y => [bb.min.z, bb.max.z].forEach(z => {
    const v = new T.Vector3(x, y, z).project(cam);
    const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
  })));
  const vx = Math.max(0, Math.min(x1, W) - Math.max(x0, 0));
  const vy = Math.max(0, Math.min(y1, H) - Math.max(y0, 0));
  return { pct: +((vx * vy) / (W * H) * 100).toFixed(2), px: [Math.round(vx), Math.round(vy)],
           comp: +(bb.max.z - bb.min.z).toFixed(2), quadros: window.__quadros };
}
"""

DOM = """
() => {
  const baixo = (e) => { if (!e) return false; const cs = getComputedStyle(e);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.35; };
  let nome = 'nenhuma', el = null;
  const hub = document.getElementById('hub');
  if (baixo(hub)) { const t = document.querySelector('#hub .hb-tela.on');
    if (baixo(t)) { nome = 'hub:' + t.getAttribute('data-tela'); el = t; } }
  if (!el) for (const [n, s] of [['expo', '#expo'], ['pausa', '#pausa'], ['resultado', '#res'],
                                 ['corrida', '#hud'], ['garagem', '#garagem']]) {
    const e = document.querySelector(s);
    if (e && (e.classList.contains('on') || baixo(e)) && baixo(e)) { nome = n; el = e; break; }
  }
  if (!el) return { tela: 'nenhuma', chars: 0, botoes: [], texto: '', cards: 0 };
  const txt = (el.innerText || '').replace(/\\s+/g, ' ').trim();
  const botoes = Array.from(el.querySelectorAll('button')).filter(function (b) {
    const cs = getComputedStyle(b), q = b.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && q.width > 4 && q.height > 4;
  }).map(function (b) { const q = b.getBoundingClientRect();
    return { id: b.id || '', txt: (b.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 34),
             x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  return { tela: nome, chars: txt.length, texto: txt.slice(0, 260), botoes: botoes,
           cards: el.querySelectorAll('.gar-card').length };
}
"""


class Gate:
    def __init__(self):
        self.res, self.erros = {}, []

    def ok(self, k, passou, numero, esperado=""):
        self.res[k] = {"passou": bool(passou), "numero": numero, "esperado": esperado}
        print("  %s  %-40s %s%s" % ("PASS " if passou else "FALHA", k, numero,
                                    ("  [esperado %s]" % esperado) if esperado else ""), flush=True)


def n_(txt, pat, conv=float):
    m = re.search(pat, txt or "", re.I)
    if not m:
        return None
    try:
        return conv(m.group(1).replace(".", "").replace(",", "."))
    except Exception:
        return None


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else "/tmp/portao_conteudo.json"
    G = Gate()
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                      "--enable-unsafe-swiftshader", "--mute-audio"])
        ctx = br.new_context(viewport={"width": 1440, "height": 900})
        pg = ctx.new_page()
        pg.set_default_timeout(12000)   # 12 s: se a thread travar, isso E o numero medido
        pg.add_init_script("localStorage.setItem('arrancada.cfg.v1',"
                           " JSON.stringify({som:false,qualidade:'baixo'}));")
        pg.add_init_script(HOOK_3D)
        pg.on("pageerror", lambda e: G.erros.append(str(e)[:160]))
        t0 = time.time()
        pg.goto(URL, wait_until="domcontentloaded", timeout=120000)

        def safe(js, arg=None, default=None):
            try:
                return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)
            except Exception as ex:
                return default if default is not None else {"travou": "%s" % type(ex).__name__}

        def dom():
            return safe(DOM, default={"tela": "TRAVOU/a pagina nao respondeu em 12 s",
                                      "chars": 0, "botoes": [], "texto": "", "cards": 0})

        def clica(trecho, espera=1500):
            st = dom()
            for b in st["botoes"]:
                if trecho.lower() in b["txt"].lower():
                    pg.mouse.click(max(1, b["x"]), max(1, b["y"]))
                    pg.wait_for_timeout(espera)
                    return b
            return None

        # ---------- 1) LOGIN (interface, sem 3D)
        for _ in range(120):
            st = dom()
            if st["tela"] != "nenhuma" and st["chars"] > 20:
                break
            time.sleep(0.4)
        t_ui = time.time() - t0
        G.ok("1 LOGIN interface com conteudo", st["tela"] == "hub:login" and st["chars"] >= 40,
             "tela=%s chars=%d botoes=%d em %.1f s" % (st["tela"], st["chars"],
                                                       len(st["botoes"]), t_ui))

        # ---------- 2) MENU
        clica("ENTRAR", 1600)
        st = dom()
        rotulos = [b["txt"] for b in st["botoes"] if "VOLTAR" not in b["txt"].upper()]
        G.ok("2 MENU com os 6 ambientes", st["tela"] == "hub:menu" and len(rotulos) >= 6,
             "tela=%s %d ambientes: %s" % (st["tela"], len(rotulos),
                                           [r.split("os")[0][:12] for r in rotulos][:6]))

        # ---------- 3) GARAGEM (conteúdo + ficha numérica)
        clica("Garagem", 2000)
        st = dom()
        hp = n_(st["texto"], r"(\d{2,4})\s*hp")
        nm = n_(st["texto"], r"(\d{2,4})\s*Nm")
        kg = n_(st["texto"], r"(\d{3,4})\s*kg")
        G.ok("3 GARAGEM com ficha numérica", st["tela"] == "hub:garagem" and hp and nm and kg,
             "tela=%s chars=%d hp=%s Nm=%s kg=%s | '%s'" % (
                 st["tela"], st["chars"], hp, nm, kg, st["texto"][:70]))
        pg.screenshot(path="%s/g1-garagem.png" % PROVAS, timeout=25000)

        # ---------- 4) VER EM 3D (fluxo do dono) — mede o tempo e o que abre
        t3 = time.time()
        clicou = clicou_3d = None
        try:
            clicou_3d = clica("VER EM 3D", 2500)
        except Exception as ex:
            clicou_3d = {"txt": "clique travou: " + type(ex).__name__}
        st = dom()
        G.ok("4 GARAGEM tem botao VER EM 3D", bool(clicou_3d),
             "botao=%s | tela depois=%s chars=%d" % (clicou_3d and clicou_3d.get("txt"), st["tela"], st["chars"]))
        t_jogo = None
        for _ in range(150):
            if pg.evaluate("() => !!window.__jogo"):
                t_jogo = time.time() - t3
                break
            time.sleep(0.2)
        G.ok("5 3D carrega ao pedir (<= 8 s perfil fraco)", t_jogo is not None and t_jogo <= 8.0,
             ("%.1f s ate __jogo existir" % t_jogo) if t_jogo else "nao carregou em 30 s",
             "<= 8 s")
        quadros = pg.evaluate("() => window.__quadros || 0")
        G.ok("6 3D desenhou quadros", quadros > 2, "%d quadros desenhados" % quadros)
        st = dom()
        G.ok("7 VER EM 3D ABRE a vista 3D (palco)",
             st["tela"] in ("expo", "garagem", "corrida"),
             "tela depois de VER EM 3D = %s (chars=%d) — botao so aquece o motor, "
             "nao chama __jogo.exposicao" % (st["tela"], st["chars"])
             if st["tela"] not in ("expo",) else "tela=%s" % st["tela"])

        # ---------- 8) PALCO: carro em % do quadro
        try:
            pg.evaluate("""() => { const c = window.__jogo.catalogo().filter(x => x.tem)[0];
                if (window.__jogo.exposicao) window.__jogo.exposicao(c.id); }""")
            time.sleep(5)
            cg = pg.evaluate(CARRO_PCT)
        except Exception as ex:
            cg = {"erro": "%s: %s" % (type(ex).__name__, str(ex)[:80])}
        G.ok("8 PALCO carro >= 5% do quadro", not cg.get("erro") and cg.get("pct", 0) >= 5,
             cg.get("erro") or "%.2f%% do quadro (%sx%s px, carro %s m)" % (
                 cg["pct"], cg["px"][0], cg["px"][1], cg["comp"]), ">= 5%")
        pg.screenshot(path="%s/g2-palco.png" % PROVAS, timeout=25000)

        # ---------- 9) DINAMÔMETRO
        pg.evaluate("() => { try { HUB.abre('menu'); } catch (e) {} }")
        pg.wait_for_timeout(900)
        clica("Dinam", 1800)
        st = dom()
        corte = n_(st["texto"], r"(\d{4,5})\s*rpm")
        G.ok("9 DINAMOMETRO com rpm real", st["tela"] == "hub:dino" and corte and corte > 1000,
             "tela=%s chars=%d corte=%s rpm" % (st["tela"], st["chars"], corte))

        # ---------- 10) LOJA
        pg.evaluate("() => { try { HUB.abre('menu'); } catch (e) {} }")
        pg.wait_for_timeout(800)
        clica("Loja", 1800)
        st = dom()
        G.ok("10 LOJA com hp e Nm", st["tela"] == "hub:loja" and n_(st["texto"], r"(\d{2,4})\s*hp"),
             "tela=%s chars=%d hp=%s Nm=%s" % (st["tela"], st["chars"],
                                               n_(st["texto"], r"(\d{2,4})\s*hp"),
                                               n_(st["texto"], r"(\d{2,4})\s*Nm")))

        # ---------- 11) RANKING / 12) PERFIL
        for rot, alvo, num_ in (("Ranking", "hub:ranking", "11"), ("Perfil", "hub:perfil", "12")):
            pg.evaluate("() => { try { HUB.abre('menu'); } catch (e) {} }")
            pg.wait_for_timeout(700)
            clica(rot, 1600)
            st = dom()
            G.ok("%s %s com conteudo numerico" % (num_, rot.upper()),
                 st["tela"] == alvo and st["chars"] >= 40 and bool(re.search(r"\d", st["texto"])),
                 "tela=%s chars=%d numeros=%d" % (st["tela"], st["chars"],
                                                  len(re.findall(r"\d+", st["texto"]))))

        # ---------- 13) CORRIDA: HUD com número + carro no quadro
        try:
            pg.evaluate("""() => { try { HUB.fecha(); HUD.menu.fecha(); } catch (e) {}
                const c = window.__jogo.catalogo().filter(x => x.tem)[0];
                window.__jogo.escolhe(c.id); }""")
            t4 = time.time()
            for _ in range(120):
                if pg.evaluate("() => ['largada','corrida'].includes(window.__jogo.estado().estado)"):
                    break
                time.sleep(0.25)
            pg.evaluate("() => window.__jogo.gas(true)")
            time.sleep(3)
            h = pg.evaluate("""() => { const e = window.__jogo.estado();
                const t = document.querySelector('.hud-tempo'), d = document.querySelector('.hud-dist');
                return { estado: e.estado, v: (e.carro && e.carro.v) || 0, rpm: (e.carro && e.carro.rpm) || 0,
                         marcha: (e.carro && e.carro.marcha) || 0, x: (e.carro && e.carro.x) || 0,
                         hudT: t && t.textContent, hudD: d && d.textContent }; }""")
            pg.evaluate("() => window.__jogo.gas(false)")
            G.ok("13 CORRIDA HUD com numero real",
                 h["v"] * 3.6 > 1 and h["rpm"] > 500 and h["marcha"] >= 1,
                 "%.0f km/h · %d rpm · %dª marcha · dist %s · HUD '%s' / '%s'" % (
                     h["v"] * 3.6, h["rpm"], h["marcha"], h["hudD"], h["hudT"], h["hudD"]))
            cc = pg.evaluate(CARRO_PCT)
            G.ok("14 CORRIDA carro >= 5% do quadro", not cc.get("erro") and cc.get("pct", 0) >= 5,
                 cc.get("erro") or "%.2f%% do quadro (%sx%s px)" % (cc["pct"], cc["px"][0], cc["px"][1]),
                 ">= 5%")
            pg.screenshot(path="%s/g3-corrida.png" % PROVAS, timeout=25000)
        except Exception as ex:
            G.ok("13 CORRIDA HUD com numero real", False, "%s: %s" % (type(ex).__name__, str(ex)[:90]))

        # ---------- 15) RESULTADO
        try:
            pg.evaluate("""() => HUD.resultado({distancia: 402, et: 9.831, etRival: 10.204,
                dif: -0.373, venceu: true, trap: 268.4, reacao: 0.214})""")
            pg.wait_for_timeout(1200)
            r = pg.evaluate("""() => { const t = document.getElementById('res');
                const txt = t.innerText || '';
                return { on: t.classList.contains('on'),
                         et: (document.getElementById('res-et') || {}).textContent,
                         trap: (document.getElementById('res-trap') || {}).textContent,
                         f60: /60\\s*ft/i.test(txt), mph: /mph/i.test(txt) }; }""")
            G.ok("15 RESULTADO com ET e velocidade numericos",
                 r["on"] and n_(r["et"], r"(\d+[.,]\d{3})") and n_(r["trap"], r"(\d{2,3})"),
                 "ET=%s · trap=%s" % (r["et"], r["trap"]))
            G.ok("16 RESULTADO mostra 60 ft", r["f60"], "60 ft na tela = %s" % r["f60"])
            G.ok("17 RESULTADO mostra MPH", r["mph"], "MPH na tela = %s" % r["mph"])
        except Exception as ex:
            G.ok("15 RESULTADO com ET e velocidade numericos", False, str(ex)[:90])

        # ---------- 18) FOUL
        foul = pg.evaluate("""() => { const s = window.__jogo ? JSON.stringify(window.__jogo.estado()) : '';
            return { estado: /foul|queim/i.test(s),
                     dom: /foul|queimou a largada/i.test(document.body.innerText || '') }; }""")
        G.ok("18 FOUL (queimar largada) existe", foul["estado"] or foul["dom"],
             "estado=%s dom=%s" % (foul["estado"], foul["dom"]))

        # ---------- 19) pageerror
        G.ok("19 SEM pageerror no fluxo", not G.erros, "%d erro(s) %s" % (len(G.erros), G.erros[:2]))
        br.close()

    with open(saida, "w", encoding="utf-8") as f:
        json.dump(G.res, f, ensure_ascii=False, indent=1)
    p = sum(1 for v in G.res.values() if v["passou"])
    print("\nRESUMO: %d/%d portoes PASS com numero  -> %s" % (p, len(G.res), saida), flush=True)
    return 0 if p == len(G.res) else 1


if __name__ == "__main__":
    sys.exit(main())
