#!/usr/bin/env python3
"""mede_vivo.py — mede o BUILD NO AR (antigo.html) NA CORRIDA, num único evaluate atômico.

Antes -> depois do C1 é o mesmo quadro, mesma luz, mesma câmera: ligo (Cenario.c1(true)),
leio, desligo, leio. 3 quadros de folga em cada estado. Banco: swiftshader (software).
"""
import json
from playwright.sync_api import sync_playwright

URL = "https://bancada.listerfy.com.br/antigo.html?qac1=7"
JS = """async () => {
  const frames = n => new Promise(res => { let i = 0; const f = () => { if (++i >= n) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const ler = () => { const i = window.__renderer.info.render; return { calls: i.calls, tri: i.triangles }; };
  const C = window.Cenario;
  if (!C) return { erro: 'Cenario ausente' };
  C.c1(true);  await frames(3); const comC1 = ler();
  C.c1(false); await frames(3); const semC1 = ler();
  C.c1(true);  await frames(3); const comC1b = ler();
  const est = window.__jogo.estado();
  return { comC1, semC1, comC1b, delta_calls: comC1.calls - semC1.calls, delta_tri: comC1.tri - semC1.tri,
           auto: C.auto(), pecas: C.pecas(), estado: est.estado, dist: est.dist, fps: est.fps,
           carro_x: est.carro && est.carro.x,
           geometrias: window.__renderer.info.memory.geometries, texturas: window.__renderer.info.memory.textures };
}"""

out = {}
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:140]))
    pg.on("pageerror", lambda e: logs.append("pageerror: " + str(e)[:140]))
    pg.goto(URL, wait_until="load", timeout=90000)
    pg.wait_for_timeout(1200)
    pg.evaluate("() => { if (window.Jogo && Jogo.carrega) Jogo.carrega(); }")
    pg.wait_for_function("() => !!window.__jogo && !!window.__renderer", timeout=120000)
    pg.wait_for_timeout(1500)
    # sai da garagem: prepara() poe estado='largada' (a arvore conta e cai na 'corrida')
    pg.evaluate("() => { try { window.__jogo.reinicia(); } catch (e) {} }")
    pg.wait_for_timeout(500)
    pg.evaluate("() => { try { window.__jogo.gas(true); } catch (e) {} }")
    try:
        pg.wait_for_function("() => { const e = window.__jogo.estado(); return (e.estado === 'largada' || e.estado === 'corrida') && e.carro !== null; }", timeout=90000)
    except Exception as ex:
        out["aviso"] = "nao entrou em corrida: " + str(ex)[:120]
    pg.wait_for_timeout(400)
    out["vivo"] = pg.evaluate(JS)
    b.close()
out["logs"] = [l for l in logs if l.startswith(("error", "pageerror", "warning"))][:10]
out["logs_boot"] = logs[-6:]
print(json.dumps(out, indent=1, ensure_ascii=False))
