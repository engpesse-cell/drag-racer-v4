#!/usr/bin/env python3
"""O teclado (pg.keyboard.press) trava, ou e' a pagina? Mede o laco antes e depois do ESC."""
import sys, time
sys.path.insert(0, "/root/arrancada/testes")
import teste_fluxo as T
from playwright.sync_api import sync_playwright

def marca(t):
    print(">> " + t, flush=True)

def bate(pg, n=3):
    """heartbeat: a pagina responde? imprime ms de cada avaliacao"""
    for i in range(n):
        t0 = time.time()
        v = pg.evaluate("() => ({q: (window.__quadros|0), t: Math.round(performance.now())})")
        marca(f"  heartbeat {i} {int((time.time()-t0)*1000)}ms {v}")

with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                   "--enable-unsafe-swiftshader", "--mute-audio"])
    pg = nav.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    pg.add_init_script("localStorage.setItem('arrancada.cfg.v1', JSON.stringify({som:false,qualidade:'baixo'}));")
    pg.goto("http://127.0.0.1:8933/_arrancada_lab/index.html", wait_until="load", timeout=90000)
    T.espera_ate(pg, "() => window.HUD && document.getElementById('garagem').classList.contains('on')", timeout=90)
    T.clica(pg, "#bt-entrar")
    T.clica(pg, "#garagem .gar-card")
    T.espera_ate(pg, "() => document.getElementById('hud').classList.contains('on')", timeout=30)
    marca("corrida rodando")
    bate(pg)
    marca("ESC por JS (dispatchEvent, sem Playwright)")
    pg.evaluate("() => window.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}))")
    time.sleep(0.4)
    marca("pausa aberta: " + str(pg.evaluate("() => document.getElementById('pausa').classList.contains('on')")))
    bate(pg, 1)
    st = pg.evaluate("""() => { const e=document.querySelector('#pausa-gar'), c=document.querySelector('.pausa-card');
        const r=e.getBoundingClientRect(), rc=c.getBoundingClientRect();
        return {gar:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],
                card:[Math.round(rc.x),Math.round(rc.y),Math.round(rc.width),Math.round(rc.height)],
                rolagem:[c.scrollTop,c.scrollHeight,c.clientHeight], vh:innerHeight}; }""")
    marca("medidas " + str(st))
    marca("clicando GARAGEM")
    T.clica(pg, "#pausa-gar")
    time.sleep(0.8)
    marca("garagem on: " + str(pg.evaluate("() => document.getElementById('garagem').classList.contains('on')")))
    marca("congelado: " + str(pg.evaluate("() => window.HUD.pausa.congelado()")))
    nav.close()
    marca("FIM")
