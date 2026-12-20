#!/usr/bin/env python3
"""mede_regente.py — MEDIÇÃO INDEPENDENTE DO REGENTE (não confia no portao_mede.py).

Correções de método em relação ao portão:
  * C4 media `#garagem` — div VAZIA do jogo (index.html:529). A garagem de verdade
    é a tela do hub: `#hub [data-tela="garagem"]` (hub.js, montaGaragem). Medido no
    nó certo.
  * C2 dependia de __expo3d, que só é escrito no estado 'exposicao' (jogo.js:1216).
    O botão VER EM 3D só faz boot (não abre exposição). Aqui a exposição é ABERTA
    pelo caminho do usuário (Loja -> toque no carro -> HUB.palco) e só então lida.
  * C3 clicava o PRIMEIRO "← VOLTAR" do DOM (há um por tela, quase todos ocultos).
    Aqui clica o da tela ativa (.on) e confere se a navegação aconteceu.
    Frames medidos por requestAnimationFrame (quadros reais), não só por
    renderer.info.render.frame.

Uso: python3 qa/mede_regente.py [--json]
"""
import json
import math
import os
import sys
import time
from datetime import datetime, timezone

BASE = "/root/arrancada"
URL = "https://bancada.listerfy.com.br/"
ARQLOG = os.path.join(BASE, "logs", "acessos-%s.jsonl" % time.strftime("%Y-%m-%d"))
SAIDA = os.path.join(BASE, "qa", "mede_regente_ultimo.json")
VW, VH = 1280, 800
ASPECT = VW / VH

JS_TELA = """(id) => {
  const t = document.querySelector('#hub [data-tela="' + id + '"]');
  if (!t) return {existe:false};
  const s = getComputedStyle(t), r = t.getBoundingClientRect();
  return { existe:true, on:t.classList.contains('on'), disp:s.display,
           opac:+s.opacity, w:Math.round(r.width), h:Math.round(r.height),
           cards:t.querySelectorAll('.hb-card,.hb-item,.hb-linha').length,
           texto:(t.innerText||'').replace(/\\s+/g,' ').trim().slice(0,70) };
}"""


def mede():
    from playwright.sync_api import sync_playwright

    r = {"quando": datetime.now(timezone.utc).isoformat(timespec="seconds"), "url": URL,
         "metodo": "regente/independente"}
    antes_log = os.path.getsize(ARQLOG) if os.path.exists(ARQLOG) else 0

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                    "--disable-dev-shm-usage"])
        pg = b.new_page(viewport={"width": VW, "height": VH})
        erros, cons = [], []
        pg.on("pageerror", lambda e: erros.append(str(e)[:140]))
        pg.on("console", lambda m: cons.append(m.type + ":" + m.text[:100]) if m.type == "error" else None)

        t = time.time()
        pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
        r["carrega_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(1400)

        t = time.time()
        pg.click("#hub [data-tela='login'] .hb-bt", timeout=8000)
        r["entrar_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(700)
        r["jogo_antes"] = pg.evaluate("() => !!window.__jogo")

        # ---------- C4: garagem SEM 3D, no nó certo do hub
        t = time.time()
        pg.click("#hub [data-tela='menu'] .hb-bt:has-text('Garagem')", timeout=8000)
        r["garagem_clique_s"] = round(time.time() - t, 2)
        pg.wait_for_timeout(600)
        r["C4_garagem_sem3d"] = pg.evaluate(JS_TELA, "garagem")
        r["jogo_apos_garagem"] = pg.evaluate("() => !!window.__jogo")

        # ---------- C1: boot do 3D pelo botão VER EM 3D do carro
        t = time.time()
        pg.click("#hub [data-tela='garagem'] .hb-card .hb-bt-mini", timeout=10000)
        boot = None
        for _ in range(60):
            if pg.evaluate("() => !!window.__renderer"):
                boot = round((time.time() - t) * 1000)
                break
            pg.wait_for_timeout(250)
        r["C1_boot3d_s"] = None if boot is None else round(boot / 1000, 2)
        r["C1_boot3d_ms"] = boot
        r["boot_etapa"] = pg.evaluate("() => window.__bootEtapa || null")
        pg.wait_for_timeout(1500)
        r["estado_jogo"] = pg.evaluate("() => { try { return window.__jogo && window.__jogo.estado ? window.__jogo.estado() : null; } catch(e){ return 'erro:'+e.message; } }")
        r["cena"] = pg.evaluate("""() => { const r=window.__renderer; return r ? {tri:r.info.render.triangles, calls:r.info.render.calls, frame:r.info.render.frame} : null; }""")

        # ---------- C3a: quadros reais em 3 s (rAF) + ms por render (bench)
        f0 = pg.evaluate("() => window.__renderer.info.render.frame")
        raf = pg.evaluate("""() => new Promise(res => {
            let n = 0; const t0 = performance.now();
            (function f(){ n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f);
                           else res({quadros:n, ms:Math.round(performance.now()-t0)}); })();
        })""")
        f1 = pg.evaluate("() => window.__renderer.info.render.frame")
        r["C3_quadros_3s"] = raf["quadros"]
        r["C3_raf_fps"] = round(raf["quadros"] / (raf["ms"] / 1000), 1)
        r["C3_frames_renderer"] = f1 - f0
        r["bench"] = pg.evaluate("() => { try { return window.__jogo.bench(5); } catch(e){ return 'erro:'+e.message; } }")

        # ---------- C3b: botão ← VOLTAR da tela ATIVA
        t = time.time()
        ant = pg.evaluate("() => (window.HUB && HUB.atual) ? HUB.atual() : null")
        try:
            pg.click("#hub .hb-tela.on .hb-voltar", timeout=10000)
            r["C3_botao"] = "respondeu"
        except Exception as e:
            r["C3_botao"] = "MORTO " + type(e).__name__
        r["C3_botao_ms"] = round((time.time() - t) * 1000)
        pg.wait_for_timeout(500)
        depois = pg.evaluate("() => (window.HUB && HUB.atual) ? HUB.atual() : null")
        r["C3_navegou"] = {"de": ant, "para": depois}

        # ---------- C2: exposição (palco 3D do carro), pelo caminho do usuário
        pg.evaluate("() => window.HUB && HUB.abre('loja')")
        pg.wait_for_timeout(700)
        r["C4_loja"] = pg.evaluate(JS_TELA, "loja")
        try:
            pg.click("#hub [data-tela='loja'] .hb-grade .hb-bt:first-child", timeout=8000)
            pg.wait_for_timeout(1200)
        except Exception as e:
            r["expo_clique"] = type(e).__name__
        e3 = pg.evaluate("() => window.__expo3d || null")
        r["expo3d"] = e3
        r["estado_expo"] = pg.evaluate("() => { try { return window.__jogo.estado(); } catch(e){ return null; } }")
        r["expo_info"] = pg.evaluate("() => { try { return window.__jogo.expo(); } catch(e){ return null; } }")
        if e3 and e3.get("dist") and e3.get("fov"):
            dist, fov = e3["dist"], math.radians(e3["fov"])
            alvo = 0.78
            alt = 1.23
            comp = e3.get("comp") or 4.46
            larg = 1.96
            frac_v = alt / (2 * dist * math.tan(fov / 2))
            frac_h = max(comp, larg) / (2 * dist * math.tan(fov / 2) * ASPECT)
            r["C2_area_pct"] = round(100 * frac_v * frac_h, 1)
            r["C2_conta"] = "alt %.2fm, comp %.2fm, dist %.2fm, fov %.1f° -> %.1f%%" % (
                alt, comp, dist, e3["fov"], r["C2_area_pct"])
        else:
            r["C2_area_pct"] = None
        # checagem ótica independente: pixels do corpo amarelo (e8b800) na captura
        try:
            pg.screenshot(path="/tmp/regente_expo.png")
            from PIL import Image
            im = Image.open("/tmp/regente_expo.png").convert("RGB")
            w, h = im.size
            px = im.load()
            amarelo = 0
            for y in range(0, h, 2):
                for x in range(0, w, 2):
                    R, G, B = px[x, y]
                    if R > 110 and G > 80 and B < 90 and R - B > 60 and G - B > 30:
                        amarelo += 1
            total = (w // 2 + 1) * (h // 2 + 1)
            r["C2_pixels_amarelos_pct"] = round(100 * amarelo / total, 1)
        except Exception as e:
            r["C2_pixels_amarelos_pct"] = "erro:" + type(e).__name__

        r["erros_pagina"] = erros[:6]
        r["console_erros"] = cons[:6]
        b.close()

    # ---------- C5: batidas do log depois do clique VER EM 3D
    novas = []
    try:
        with open(ARQLOG) as f:
            f.seek(antes_log)
            for linha in f:
                try:
                    d = json.loads(linha)
                except Exception:
                    continue
                if d.get("tipo") == "batida":
                    novas.append(d)
    except FileNotFoundError:
        pass
    seq = sorted(d.get("ms_desde_abertura", 0) for d in novas)
    r["log_batidas_total"] = len(seq)
    r["log_primeira_ms"] = seq[0] if seq else None
    r["log_ultima_ms"] = seq[-1] if seq else None
    gaps = [seq[i + 1] - seq[i] for i in range(len(seq) - 1)]
    r["log_maior_gap_ms"] = max(gaps) if gaps else None
    r["log_gaps"] = gaps[-8:]
    return r


def julga(r):
    c = {}
    b = r.get("C1_boot3d_s")
    c["C1_boot3d"] = ("PASS", "%ss (alvo <=8s)" % b) if (b is not None and b <= 8) else ("FALHA", "boot3d=%s" % b)

    a = r.get("C2_area_pct")
    c["C2_carro_quadro"] = ("PASS", "%s%% do quadro (alvo >=5%%)" % a) if (a is not None and a >= 5) \
        else ("FALHA", "area=%s%%" % a)

    q = r.get("C3_quadros_3s") or 0
    ok_btn = r.get("C3_botao") == "respondeu" and (r.get("C3_navegou") or {}).get("de") != (r.get("C3_navegou") or {}).get("para")
    c["C3_aba_viva"] = ("PASS", "%s quadros/3s · botao=%sms (%s->%s)" % (
        q, r.get("C3_botao_ms"), (r.get("C3_navegou") or {}).get("de"), (r.get("C3_navegou") or {}).get("para"))) \
        if (q > 0 and ok_btn) else ("FALHA", "quadros/3s=%s · botao=%s · navegou=%s" % (
            q, r.get("C3_botao"), r.get("C3_navegou")))

    g = r.get("C4_garagem_sem3d") or {}
    loja = r.get("C4_loja") or {}
    c["C4_telas_conteudo"] = ("PASS", "garagem %s cards sem 3D (__jogo=%s) · loja %s cards" % (
        g.get("cards"), r.get("jogo_apos_garagem"), loja.get("cards"))) \
        if (g.get("cards") or 0) > 0 and g.get("on") and loja.get("cards") else \
        ("FALHA", "garagem on=%s cards=%s · loja cards=%s" % (g.get("on"), g.get("cards"), loja.get("cards")))

    n, gap = r.get("log_batidas_total"), r.get("log_maior_gap_ms")
    c["C5_log_sem_buraco"] = ("PASS", "%s batidas, maior buraco %sms, ultima em %sms" % (n, gap, r.get("log_ultima_ms"))) \
        if (n or 0) >= 5 and (gap is None or gap <= 6000) else \
        ("FALHA", "%s batidas, maior buraco %sms" % (n, gap))
    return c


def main():
    r = mede()
    v = julga(r)
    r["veredito"] = v
    r["pass"] = sum(1 for x in v.values() if x[0] == "PASS")
    r["total"] = len(v)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    json.dump(r, open(SAIDA, "w"), ensure_ascii=False, indent=1)
    if "--json" in sys.argv:
        print(json.dumps(r, ensure_ascii=False, indent=1))
        return
    print("MEDIÇÃO DO REGENTE — %s  (%d/%d PASS)" % (r["quando"], r["pass"], r["total"]))
    for k, (est, det) in v.items():
        print("  %-16s %-5s %s" % (k, est, det))
    print("\nextras: estado=%s · quadros/3s=%s (rAF %s fps, swiftshader) · frames renderer=%s · bench=%s" % (
        r.get("estado_jogo"), r.get("C3_quadros_3s"), r.get("C3_raf_fps"),
        r.get("C3_frames_renderer"), r.get("bench")))
    print("conta C2: %s · pixels amarelos: %s%%" % (r.get("C2_conta"), r.get("C2_pixels_amarelos_pct")))
    print("gaps log: %s" % r.get("log_gaps"))


if __name__ == "__main__":
    main()
