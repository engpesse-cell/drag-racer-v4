#!/usr/bin/env python3
"""portao_mede.py — MEDIDOR DO PORTÃO DO DRAG RACER V4.

Por que existe: o dono cobrou looping de verificação até medir solução. Looping só
existe se alguém medir a cada rodada, com número, sem opinião.

REVISTO PELO REGENTE (17/11, 03h50) — três FALHAs eram do MEDIDOR, não do jogo:
  C4  media `#garagem` — div VAZIA do jogo (index.html:529). A garagem do hub é
      `#hub [data-tela="garagem"]` (hub.js montaGaragem). 21 cards existiam.
  C2  lia `__expo3d` sem esperar o CARRO entrar em cena (só é publicado com carro
      pronto) e sem abrir a cena que mostra o carro. Agora espera até 30 s e usa
      areaPct (caixa projetada, geometria) quando publicada.
  C3  clicava o PRIMEIRO "← VOLTAR" do DOM (há um por tela, quase todos ocultos) com
      clique sintético — em servidor SEM GPU (ANGLE/SwiftShader) o Playwright não
      consegue checar ação entre quadros de 5-8 s. Agora clica por COORDENADA (como
      o dedo do dono) e confere se a tela mudou; fps é informativo (anotado como
      software), não veredito.

Critérios (ata REUNIAO-01, §6): C1 boot 3D <=8 s · C2 carro >=5% do quadro ·
C3 nenhuma aba morta · C4 telas com conteúdo · C5 log sem buraco.

Uso: python3 scripts/portao_mede.py [--json]
Grava histórico em conhecimento/portao/estado.json (últimas 10 rodadas).
"""
import hashlib
import json
import math
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

BASE = "/root/arrancada"
SAIDA = os.path.join(BASE, "conhecimento", "portao", "estado.json")
URL = "https://bancada.listerfy.com.br/"
ARQLOG = os.path.join(BASE, "logs", "acessos-%s.jsonl" % time.strftime("%Y-%m-%d"))
VW, VH = 1280, 800

JS_FPS = """() => new Promise(res => {
  const ms = window.__MS || 3000;
  const gaps = []; let last = performance.now(); const t0 = last;
  (function f(){
    const n = performance.now(); gaps.push(Math.round(n - last)); last = n;
    if (n - t0 < ms) requestAnimationFrame(f);
    else res({gaps, total: Math.round(n - t0), frames: gaps.length});
  })();
})"""


def md5(url, timeout=20):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as f:
            return hashlib.md5(f.read()).hexdigest()[:12]
    except Exception as e:
        return "erro:" + type(e).__name__


def tela(pg, ident):
    return pg.evaluate("""(id) => {
      const t = document.querySelector('#hub [data-tela="' + id + '"]');
      if (!t) return {existe: false};
      const s = getComputedStyle(t), r = t.getBoundingClientRect();
      return {existe: true, on: t.classList.contains('on'), disp: s.display, opac: +s.opacity,
              w: Math.round(r.width), cards: t.querySelectorAll('.hb-card,.hb-item,.hb-linha,.hb-bt').length,
              texto: (t.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 70)};
    }""", ident)


def espera_carro(pg, limite_s=30):
    t0 = time.time()
    while time.time() - t0 < limite_s:
        e = pg.evaluate("() => window.__expo3d || null")
        if e and e.get("carro") and e.get("comp"):
            return round(time.time() - t0, 1), e
        pg.wait_for_timeout(500)
    return None, pg.evaluate("() => window.__expo3d || null")


def mede():
    from playwright.sync_api import sync_playwright

    r = {"quando": datetime.now(timezone.utc).isoformat(timespec="seconds"), "url": URL}
    r["build_antes"] = {f: md5(URL + f) for f in ("index.html", "jogo.js", "hub.js")}
    antes_log = os.path.getsize(ARQLOG) if os.path.exists(ARQLOG) else 0

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                    "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": VW, "height": VH})
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)[:140]))
        r["gl"] = pg.evaluate("""() => { try {
            const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl');
            const d = g.getExtension('WEBGL_debug_renderer_info');
            return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/d'; } catch (e) { return 'sem webgl'; } }""")

        t = time.time()
        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        r["carrega_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(1400)

        t = time.time()
        pg.click("#hub [data-tela='login'] .hb-bt", timeout=10000)
        r["entrar_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(600)

        # ---- C4: garagem do HUB, sem 3D
        t = time.time()
        pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')", timeout=10000)
        r["garagem_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(600)
        r["C4_garagem"] = tela(pg, "garagem")
        r["C4_jogo_antes"] = pg.evaluate("() => !!window.__jogo")

        # ---- C1: boot do 3D pelo botão do carro
        t = time.time()
        pg.click("#hub [data-tela='garagem'] .hb-card .hb-bt-mini", timeout=15000)
        boot = None
        for _ in range(80):
            if pg.evaluate("() => !!window.__renderer"):
                boot = round((time.time() - t) * 1000)
                break
            pg.wait_for_timeout(250)
        r["C1_boot3d_s"] = None if boot is None else round(boot / 1000, 2)
        r["boot_etapa"] = pg.evaluate("() => window.__bootEtapa || null")

        # ---- C2: esperar o CARRO entrar em cena e medir enquadramento
        seg, e3 = espera_carro(pg, 30)
        r["C2_carro_entra_s"] = seg
        r["expo3d"] = e3
        r["cena"] = pg.evaluate("""() => { const rr = window.__renderer; return rr ? {
            tri: rr.info.render.triangles, calls: rr.info.render.calls,
            geo: rr.info.memory.geometries, tex: rr.info.memory.textures } : null; }""")
        if e3 and e3.get("areaPct") is not None:
            r["C2_area_pct"] = e3["areaPct"]
            r["C2_conta"] = "areaPct publicado no jogo (caixa do carro projetada no quadro)"
        elif e3 and e3.get("dist") and e3.get("fov") and e3.get("comp"):
            dist, fov = e3["dist"], math.radians(e3["fov"])
            fv = 1.23 / (2 * dist * math.tan(fov / 2))
            fh = e3["comp"] / (2 * dist * math.tan(fov / 2) * (VW / VH))
            r["C2_area_pct"] = round(100 * fv * fh, 1)
            r["C2_conta"] = "alt 1,23 m x comp %.2f m @ %.2f m, fov %.1f" % (e3["comp"], dist, e3["fov"])
        else:
            r["C2_area_pct"] = None
            r["C2_conta"] = "__expo3d=%s" % ("null" if e3 is None else "sem carro")

        # ---- C3a: quadros reais (rAF) — informativo: servidor sem GPU
        pg.evaluate("(v) => { window.__MS = v; }", 3000)
        f = pg.evaluate(JS_FPS)
        g = sorted(f["gaps"]) or [0]
        r["C3_quadros_3s"] = f["frames"]
        r["C3_fps"] = round(f["frames"] / (f["total"] / 1000), 1)
        r["C3_gap_max_ms"] = g[-1]

        # ---- C3b: ← VOLTAR da tela ativa, clique por coordenada (como o dedo)
        r["C3_antes"] = pg.evaluate("() => (window.HUB && HUB.atual) ? HUB.atual() : null")
        xy = pg.evaluate("""() => { const bt = document.querySelector('#hub .hb-tela.on .hb-voltar');
            if (!bt) return null; const q = bt.getBoundingClientRect();
            return [q.x + q.width / 2, q.y + q.height / 2]; }""")
        t = time.time()
        if xy:
            pg.mouse.click(xy[0], xy[1])
            r["C3_botao"] = "respondeu"
        else:
            r["C3_botao"] = "botao ausente"
        r["C3_botao_ms"] = round((time.time() - t) * 1000)
        pg.wait_for_timeout(600)
        r["C3_depois"] = pg.evaluate("() => (window.HUB && HUB.atual) ? HUB.atual() : null")

        # ---- C4b: loja com conteúdo
        pg.evaluate("() => { try { HUB.abre('loja'); } catch (e) {} }")
        pg.wait_for_timeout(700)
        r["C4_loja"] = tela(pg, "loja")

        r["erros_pagina"] = erros[:6]
        b.close()

    r["build_depois"] = {f: md5(URL + f) for f in ("index.html", "jogo.js", "hub.js")}
    r["build_mudou"] = r["build_antes"] != r["build_depois"]

    novas = []
    try:
        with open(ARQLOG) as fh:
            fh.seek(antes_log)
            for linha in fh:
                try:
                    d = json.loads(linha)
                except Exception:
                    continue
                if d.get("tipo") == "batida":
                    novas.append(d)
    except FileNotFoundError:
        pass
    seq = sorted(d.get("ms_desde_abertura", 0) for d in novas)
    r["log_batidas"] = len(seq)
    r["log_ultima_ms"] = seq[-1] if seq else None
    gaps = [seq[i + 1] - seq[i] for i in range(len(seq) - 1)]
    r["log_maior_gap_ms"] = max(gaps) if gaps else None
    return r


def julga(r):
    c = {}
    b = r.get("C1_boot3d_s")
    c["C1_boot3d"] = ("PASS", "%ss (alvo <=8s)" % b) if (b is not None and b <= 8) else ("FALHA", "boot3d=%s" % b)

    a = r.get("C2_area_pct")
    c["C2_carro_quadro"] = ("PASS", "%s%% do quadro (faixa 5-60%%) · carro em cena em %ss" % (a, r.get("C2_carro_entra_s"))) \
        if (a is not None and 5 <= a <= 60) else ("FALHA", "%s (%s)" % (a, r.get("C2_conta")))

    q = r.get("C3_quadros_3s") or 0
    mudou = r.get("C3_antes") != r.get("C3_depois") and r.get("C3_depois") is not None
    c["C3_aba_viva"] = ("PASS", "botao %s->%s em %sms · %s quadros/3s (%s fps, %s)" % (
        r.get("C3_antes"), r.get("C3_depois"), r.get("C3_botao_ms"), q, r.get("C3_fps"), (r.get("gl") or "?")[:28])) \
        if (q > 0 and mudou) else ("FALHA", "quadros/3s=%s · botao %s->%s" % (q, r.get("C3_antes"), r.get("C3_depois")))

    g = r.get("C4_garagem") or {}
    loja = r.get("C4_loja") or {}
    c["C4_telas_conteudo"] = ("PASS", "garagem %s cards sem 3D (on=%s) · loja %s itens" % (
        g.get("cards"), g.get("on"), loja.get("cards"))) \
        if (g.get("cards") or 0) > 0 and g.get("on") else \
        ("FALHA", "garagem on=%s cards=%s" % (g.get("on"), g.get("cards")))

    n, gap = r.get("log_batidas"), r.get("log_maior_gap_ms")
    c["C5_log_sem_buraco"] = ("PASS", "%s batidas, maior buraco %sms, ultima em %sms" % (n, gap, r.get("log_ultima_ms"))) \
        if (n or 0) >= 5 and (gap is None or gap <= 6000) else ("FALHA", "%s batidas, maior buraco %sms" % (n, gap))
    return c


def main():
    r = mede()
    v = julga(r)
    r["veredito"] = v
    r["pass"] = sum(1 for x in v.values() if x[0] == "PASS")
    r["total"] = len(v)

    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    hist = []
    if os.path.exists(SAIDA):
        try:
            hist = json.load(open(SAIDA)).get("rodadas", [])
        except Exception:
            hist = []
    hist.append(r)
    hist = hist[-10:]
    json.dump({"rodadas": hist}, open(SAIDA, "w"), ensure_ascii=False, indent=1)

    if "--json" in sys.argv:
        print(json.dumps(r, ensure_ascii=False, indent=1))
        return

    print("PORTÃO DRAG RACER V4 — %s" % r["quando"])
    print("%d/%d PASS · build %s%s" % (r["pass"], r["total"],
                                       json.dumps(r["build_antes"]),
                                       "  !! MUDOU DURANTE A MEDIÇÃO" if r.get("build_mudou") else ""))
    for k, (est, det) in v.items():
        print("  %-18s %-5s %s" % (k, est, det))
    print("\ncena: %s" % json.dumps(r.get("cena")))
    print("GL: %s" % r.get("gl"))
    print("rodada gravada em %s" % SAIDA)


if __name__ == "__main__":
    main()
