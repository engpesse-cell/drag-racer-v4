#!/usr/bin/env python3
# s40.py — frente 40: orçamento de quadro medido NO BUILD NO AR (headless Chromium + WebGL2/SwiftShader).
# Mede: ms por subsistema (instrumento do próprio jogo: __jogo.bench), draw calls, triângulos,
# intervalo de rAF (p50/p95/p99 + lista de travadas), long tasks e contagem de objetos de cena.
# AVISO: o rasterizador aqui é SwiftShader (CPU). "render" NÃO é tempo de GPU real.
import json, statistics
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8899/jogo.html?carro=corvette&auto=1"

JS_RAF = """
(ms) => new Promise(res => {
  const iv = [], t0 = performance.now(); let last = t0;
  function f(t) {
    iv.push([Math.round(t - t0), +(t - last).toFixed(1)]); last = t;
    if (t - t0 < ms) requestAnimationFrame(f); else res(iv.slice(1));
  }
  requestAnimationFrame(f);
  setTimeout(() => res(iv.slice(1)), ms + 700);   // headless para de emitir rAF quando ocioso
})
"""

def pct(v, q):
    if not v:
        return None
    s = sorted(v)
    return round(s[min(len(s) - 1, int(len(s) * q))], 2)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until="load", timeout=30000)
    pg.wait_for_function("()=>window.__pronto && window.__pronto.veiculo && window.__pronto.rodas", timeout=60000)
    pg.wait_for_timeout(3000)

    out = {"url": URL, "viewport": "1440x900",
           "renderer": pg.evaluate("()=>{const c=document.createElement('canvas');const g=c.getContext('webgl2');"
                                   "const d=g.getExtension('WEBGL_debug_renderer_info');"
                                   "return d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):'?'}"),
           "pronto": pg.evaluate("()=>window.__pronto"),
           "cena": pg.evaluate("()=>window.__jogo.cena()")}

    benches = [pg.evaluate("(n)=>window.__jogo.bench(n)", 60) for _ in range(3)]
    out["bench_mediana"] = {k: round(statistics.median([x[k] for x in benches]), 3)
                            for k in ["fisica", "pista", "hud", "particulas", "render"]}
    out["bench_mediana"].update({k: benches[-1][k] for k in ["calls", "tris", "geo", "tex"]})

    # 4 s de quadros, com o momento de cada travada
    iv = pg.evaluate(JS_RAF, 4000)
    dur = [x[1] for x in iv]
    out["raf_4s"] = {
        "frames": len(iv), "p50": pct(dur, .5), "p95": pct(dur, .95), "p99": pct(dur, .99),
        "max": round(max(dur), 1) if dur else None,
        "travadas_ms": [[x[0], x[1]] for x in iv if x[1] > 500],
        "acima_16_7": sum(1 for d in dur if d > 16.7),
        "acima_33": sum(1 for d in dur if d > 33.4),
    }
    # depois de tudo carregado: o quadro fica estável? (headless congela rAF quando não há dano)
    pg.wait_for_timeout(3000)
    iv2 = pg.evaluate(JS_RAF, 3000)
    d2 = [x[1] for x in iv2]
    out["raf_estavel"] = {"frames": len(iv2), "p50": pct(d2, .5), "p95": pct(d2, .95),
                          "max": round(max(d2), 1) if d2 else None,
                          "acima_500ms": sum(1 for d in d2 if d > 500),
                          "valido": bool(d2)}

    pg.evaluate("""()=>{window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(Math.round(e.duration))}).observe({entryTypes:['longtask']});}""")
    pg.wait_for_timeout(6000)
    out["longtasks_ms"] = pg.evaluate("()=>window.__lt")
    out["resource"] = pg.evaluate("""()=>performance.getEntriesByType('resource')
        .filter(r=>/glb|gltf|js$|wasm/.test(r.name)).map(r=>[r.name.split('/').pop(), Math.round(r.duration)])
        .sort((a,b)=>b[1]-a[1]).slice(0,8)""")
    out["pageerrors"] = erros
    print(json.dumps(out, indent=1, ensure_ascii=False))
    b.close()
