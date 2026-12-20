#!/usr/bin/env python3
import json, time
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:120]))
    pg.on("pageerror", lambda e: logs.append("pageerror: " + str(e)[:160]))
    pg.goto("https://bancada.listerfy.com.br/antigo.html?qac1=6", wait_until="load", timeout=60000)
    pg.wait_for_timeout(900)
    pg.evaluate("()=>{if(window.Jogo&&Jogo.carrega)Jogo.carrega();}")
    pg.wait_for_function("()=>!!window.__jogo && !!window.__renderer", timeout=90000)
    print("cenario?", pg.evaluate("()=>window.Cenario?window.Cenario.auto():'AUSENTE'"))
    r = pg.evaluate("""()=>{ try{ window.__jogo.escolhe('ferrari'); return 'ok'; }catch(e){ return 'ERRO '+e.message; } }""")
    print("escolhe:", r)
    for i in range(12):
        pg.wait_for_timeout(3000)
        d = pg.evaluate("""()=>{const e=window.__jogo.estado();
          return {estado:e.estado, dist:e.dist, fps:e.fps, carro:e.carro&&e.carro.x,
                  cen: window.Cenario?{on:Cenario.pecas().on,auto:Cenario.auto(),beira:Cenario.pecas().beira,c1:Cenario.pecas().c1}:'ausente',
                  calls: window.__renderer.info.render.calls, tri: window.__renderer.info.render.triangles};}""")
        print(i * 3, d)
    ATOM = """async () => {
      const frames = n => new Promise(res => { let i = 0; const f = () => { if (++i >= n) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const ler = () => { const i = window.__renderer.info.render; return { calls: i.calls, tri: i.triangles }; };
      const C = window.Cenario;
      C.c1(true);  await frames(4); const comC1 = ler();
      C.c1(false); await frames(4); const semC1 = ler();
      C.c1(true);  await frames(4); const comC1b = ler();
      const e = window.__jogo.estado();
      return { comC1, semC1, comC1b, d_calls: comC1.calls - semC1.calls, d_tri: comC1.tri - semC1.tri,
               estado: e.estado, carro: e.carro && +e.carro.x.toFixed(1), fps: e.fps,
               geo: window.__renderer.info.memory.geometries, tex: window.__renderer.info.memory.textures };
    }"""
    print("ATOMICO:", json.dumps(pg.evaluate(ATOM)))
    print("INVENTARIO:", json.dumps(pg.evaluate("()=>window.Cenario.inventario()")))
    print("LOGS:", [l for l in logs if "erro" in l.lower() or "error" in l.lower()][:6])
    b.close()
