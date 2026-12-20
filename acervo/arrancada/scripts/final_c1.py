#!/usr/bin/env python3
"""final_c1.py — um run, todas as provas no BUILD NO AR (antigo.html, cenario.js?v=7)."""
import json
from playwright.sync_api import sync_playwright

ATOM = """async () => {
  const frames = n => new Promise(res => { let i = 0; const f = () => { if (++i >= n) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const ler = () => { const i = window.__renderer.info.render; return { calls: i.calls, tri: i.triangles }; };
  const C = window.Cenario;
  const out = {};
  C.pista('rota66'); C.c1(true); await frames(4);
  out.quadro_livre = ler();                      // varia com o frustum (referencia)
  out.c1 = C.medir();                            // MESMO estado, 2 desenhos: delta do C1
  out.pistas = C.medirPista('rota66', 'aeroporto');
  const e = window.__jogo.estado();
  out.estado = e.estado; out.dist = e.dist; out.fps = e.fps; out.carro = e.carro && +e.carro.x.toFixed(1);
  out.geo = window.__renderer.info.memory.geometries; out.tex = window.__renderer.info.memory.textures;
  out.pecas = C.pecas(); out.auto = C.auto();
  return out;
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl"])
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    logs = []
    pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:120]))
    pg.on("pageerror", lambda e: logs.append("pageerror: " + str(e)[:160]))
    pg.goto("https://bancada.listerfy.com.br/antigo.html?qac1=8", wait_until="load", timeout=60000)
    pg.wait_for_timeout(900)
    pg.evaluate("()=>{if(window.Jogo&&Jogo.carrega)Jogo.carrega();}")
    pg.wait_for_function("()=>!!window.__jogo && !!window.__renderer", timeout=90000)
    pg.evaluate("()=>{try{window.__jogo.escolhe('ferrari')}catch(e){}}")
    pg.wait_for_function("()=>window.Cenario && Cenario.auto()==='montado'", timeout=60000)
    pg.wait_for_timeout(6000)
    pg.evaluate("()=>{try{window.__jogo.gas(true)}catch(e){}}")
    pg.wait_for_function("()=>{const e=window.__jogo.estado().estado; return e==='corrida'||e==='largada';}", timeout=90000)
    print("VIVO:", json.dumps(pg.evaluate(ATOM)))
    print("INVENTARIO:", json.dumps(pg.evaluate("()=>window.Cenario.inventario()")))
    print("ERROS:", [l for l in logs if l.startswith(("error", "pageerror"))][:6])
    b.close()
