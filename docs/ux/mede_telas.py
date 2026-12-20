#!/usr/bin/env python3
"""MEDE AS TELAS DO JOGO NO AR — e prova o teclado tela por tela.

CORREÇÃO DE ROTA (18/11): eu tinha dito ao dono que o hub "não tem navegação de teclado".
Está ERRADO: `hub.js:1124` tem setas + Home/End + Enter/Espaço + Esc + Tab. O que este
script mede agora é a VERDADE por tela: quantos itens existem, se as setas movem o foco,
se Enter aciona, se Esc volta, e se cada tela tem alvo ≥ 44 px, fonte ≥ 12 px, overflow,
sobreposição de texto (px) e contraste no pixel.

Uso: python3 mede_telas.py [desktop|celular]
Saída: medicao-<ep>.json + uma linha por tela no stdout.
"""
import io
import json
import os
import re
import sys
import time
from collections import Counter

from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("ARRANCADA_UX_URL", "https://bancada.listerfy.com.br/")
AQUI = os.path.dirname(os.path.abspath(__file__))
ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--mute-audio"]

TELAS = [("login", "login"), ("menu", "menu"), ("dino", "dinamometro"),
         ("loja", "loja"), ("pre", "pre-corrida"), ("ranking", "ranking"),
         ("perfil", "perfil")]


def espera(pg, js, timeout=120, desc=""):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if pg.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(0.2)
    raise RuntimeError("timeout " + (desc or js[:50]))


MEDIDOR = """(s) => {
  const raiz = document.querySelector(s);
  if (!raiz) return {ok: false};
  const vis = (e) => { const c = getComputedStyle(e);
    if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false;
    const q = e.getBoundingClientRect();
    return q.width > 1 && q.height > 1; };
  const alvos = [], textos = [], blocos = [];
  raiz.querySelectorAll('button,a,[role=button],input,select,[tabindex]').forEach(function (e) {
    if (!vis(e)) return;
    const q = e.getBoundingClientRect();
    alvos.push({t: (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 26),
                w: Math.round(q.width), h: Math.round(q.height), tag: e.tagName});
  });
  raiz.querySelectorAll('*').forEach(function (e) {
    if (!vis(e)) return;
    const cs = getComputedStyle(e);
    const px = parseFloat(cs.fontSize) || 16;
    const t = Array.from(e.childNodes).filter(n => n.nodeType === 3)
      .map(n => n.textContent.trim()).join(' ').trim();
    const q = e.getBoundingClientRect();
    if (t) {
      textos.push({t: t.slice(0, 30), px: px, cor: cs.color,
                   negrito: (parseInt(cs.fontWeight, 10) || 400) >= 700,
                   x: q.x, y: q.y, w: q.width, h: q.height});
      blocos.push({t: t.slice(0, 30), x: q.x, y: q.y, w: q.width, h: q.height});
    }
  });
  return {ok: true, alvos: alvos, textos: textos, blocos: blocos,
          overflow: {x: raiz.scrollWidth - raiz.clientWidth,
                     y: raiz.scrollHeight - raiz.clientHeight}};
}"""


def lum(rgb):
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])


def pior_contraste(pg, med, limite=16):
    textos = sorted(med["textos"], key=lambda a: a["px"])[:limite]
    out = []
    for a in textos:
        try:
            png = pg.screenshot(clip={"x": max(0, a["x"]), "y": max(0, a["y"]),
                                      "width": max(4, min(a["w"], 620)),
                                      "height": max(4, min(a["h"], 220))}, timeout=15000)
            img = Image.open(io.BytesIO(png)).convert("RGB").resize((64, 32))
            cores = Counter()
            for p in img.getdata():
                cores[(p[0] // 12 * 12, p[1] // 12 * 12, p[2] // 12 * 12)] += 1
            fundo = cores.most_common(1)[0][0]
            m = re.match(r"rgba?\(([^)]+)\)", a["cor"] or "")
            if not m:
                continue
            fg = [float(v) for v in m.group(1).split(",")[:3]]
            L1, L2 = lum(fundo), lum(fg)
            r = (max(L1, L2) + 0.05) / (min(L1, L2) + 0.05)
            exige = 3.0 if (a["px"] >= 24 or (a["negrito"] and a["px"] >= 18.66)) else 4.5
            out.append({"txt": a["t"], "razao": round(r, 2), "exige": exige,
                        "px": a["px"], "fundo": "rgb%s" % (fundo,)})
        except Exception:
            continue
    out.sort(key=lambda f: f["razao"])
    return out


def sobreposicoes(med):
    achados = []
    bs = med["blocos"]
    for i, a in enumerate(bs):
        for b in bs[i + 1:]:
            ix = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
            iy = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"])
            if ix > 8 and iy > 8 and a["t"] != b["t"]:
                achados.append({"a": a["t"], "b": b["t"], "px": int(ix * iy),
                                "ix": int(ix), "iy": int(iy)})
    achados.sort(key=lambda x: -x["px"])
    return achados[:5]


def teclado(pg, sel):
    """Setas movem o foco? Enter aciona? Esc volta? — medido, não deduzido."""
    antes = pg.evaluate("() => document.activeElement ? document.activeElement.textContent.slice(0,26) : null")
    pg.keyboard.press("ArrowDown")
    time.sleep(0.2)
    d1 = pg.evaluate("() => document.activeElement ? document.activeElement.textContent.slice(0,26) : null")
    pg.keyboard.press("Enter")
    time.sleep(0.8)
    depois = pg.evaluate("() => window.HUB && window.HUB.atual ? window.HUB.atual() : null")
    pg.keyboard.press("Escape")
    time.sleep(0.7)
    voltou = pg.evaluate("() => window.HUB && window.HUB.atual ? window.HUB.atual() : null")
    return {"foco_antes": antes, "foco_depois_seta": d1,
            "seta_moveu": antes != d1, "enter_foi_para": depois, "esc_voltou_para": voltou}


def main():
    cel = len(sys.argv) > 1 and sys.argv[1] == "celular"
    vp = {"width": 390, "height": 844} if cel else {"width": 1440, "height": 900}
    res = {"viewport": vp, "telas": {}}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=ARGS)
        ctx = b.new_context(viewport=vp, device_scale_factor=1, has_touch=cel, is_mobile=cel)
        pg = ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:160]))
        pg.goto(URL, wait_until="load", timeout=120000)
        espera(pg, "() => !!window.HUB", 120, "hub")
        time.sleep(1.2)
        pg.evaluate("() => { try { const b = document.querySelector('#hub .hb-tela.on .hb-bt');"
                    " if (b) b.click(); } catch(e){} }")
        time.sleep(1.0)

        for tela, nome in TELAS:
            pg.evaluate("(t) => window.HUB.abre(t)", tela)
            time.sleep(1.1)
            med = pg.evaluate(MEDIDOR, "#hub .hb-tela.on")
            if not med.get("ok"):
                res["telas"][nome] = {"erro": "sem tela"}
                continue
            alvo_min = min((min(a["w"], a["h"]) for a in med["alvos"]), default=0)
            pequenos = sorted({t["t"] for t in med["textos"] if t["px"] < 12})
            ct = pior_contraste(pg, med)
            tk = teclado(pg, "#hub .hb-tela.on")
            pg.evaluate("() => window.HUB.abre('menu')")
            time.sleep(0.4)
            r = {"botoes": len(med["alvos"]), "alvo_min_px": alvo_min,
                 "fonte_min_px": min((t["px"] for t in med["textos"]), default=0),
                 "textos_abaixo_12px": pequenos[:6], "overflow": med["overflow"],
                 "sobreposicoes": sobreposicoes(med),
                 "falhas_contraste": [c for c in ct if c["razao"] < c["exige"]][:4],
                 "teclado": tk}
            res["telas"][nome] = r
            print("%-13s itens=%-3d alvo_min=%-3d fonte_min=%-5.1f ovf=%s sobre=%d ct_falha=%d seta=%s esc=%s" % (
                nome, r["botoes"], alvo_min, r["fonte_min_px"], r["overflow"],
                len(r["sobreposicoes"]), len(r["falhas_contraste"]),
                tk["seta_moveu"], tk["esc_voltou_para"]), flush=True)

        # ---------------- GARAGEM (o dono viu texto por baixo do painel lá)
        try:
            pg.evaluate("() => window.HUB.abre('menu')")
            time.sleep(0.6)
            idx = pg.evaluate("""() => Array.from(document.querySelectorAll('#hub .hb-tela.on .hb-bt'))
                .findIndex(e => (e.textContent||'').toLowerCase().indexOf('garagem') >= 0)""")
            pg.evaluate("(i) => document.querySelectorAll('#hub .hb-tela.on .hb-bt')[i].click()", max(0, idx))
            time.sleep(2.5)
            med = pg.evaluate(MEDIDOR, "#garagem")
            alvo_min = min((min(a["w"], a["h"]) for a in med["alvos"]), default=0)
            ct = pior_contraste(pg, med)
            # teclado na garagem
            pg.keyboard.press("ArrowDown")
            time.sleep(0.3)
            foco = pg.evaluate("() => document.activeElement ? (document.activeElement.textContent||'').slice(0,30) : null")
            res["garagem"] = {"itens": len(med["alvos"]), "alvo_min_px": alvo_min,
                              "fonte_min_px": min((t["px"] for t in med["textos"]), default=0),
                              "textos_abaixo_12px": sorted({t["t"] for t in med["textos"] if t["px"] < 12})[:6],
                              "overflow": med["overflow"], "sobreposicoes": sobreposicoes(med),
                              "falhas_contraste": [c for c in ct if c["razao"] < c["exige"]][:5],
                              "foco_apos_seta": foco}
            print("garagem       itens=%-3d alvo_min=%-3d fonte_min=%-5.1f ovf=%s sobre=%d ct_falha=%d foco_seta=%r" % (
                len(med["alvos"]), alvo_min, res["garagem"]["fonte_min_px"], med["overflow"],
                len(res["garagem"]["sobreposicoes"]), len(res["garagem"]["falhas_contraste"]), foco), flush=True)
        except Exception as e:
            res["garagem"] = {"erro": "%s: %s" % (type(e).__name__, e)}
            print("garagem FALHOU: %s" % e, flush=True)

        res["pageerror"] = erros
        ctx.close()
        b.close()

    saida = os.path.join(AQUI, "medicao-%s.json" % ("celular" if cel else "desktop"))
    with open(saida, "w") as f:
        json.dump(res, f, indent=1, ensure_ascii=False)
    print("OK -> %s (%d pageerror)" % (saida, len(res["pageerror"])))


if __name__ == "__main__":
    main()
