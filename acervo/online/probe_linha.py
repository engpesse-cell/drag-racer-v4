import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br/antigo.html"

REC = """
() => {
  if (window.__rec) return 'ja';
  window.__rec = {t0: performance.now(), ev: [], frames: 0, fps: []};
  const j = window.__jogo;
  let ultFase = null, ultEst = null, ultF = performance.now(), nf = 0;
  function loop() {
    requestAnimationFrame(loop);
    const agora = performance.now();
    nf++; window.__rec.frames++;
    if (agora - ultF >= 1000) { window.__rec.fps.push(Math.round(nf*1000/(agora-ultF))); nf = 0; ultF = agora; }
    if (!j || !j.estado) return;
    let s; try { s = j.estado(); } catch (e) { return; }
    const fase = s && s.arvore && s.arvore.fase;
    if (fase !== ultFase) {
      window.__rec.ev.push({t: Math.round(agora - window.__rec.t0), tipo: 'arvore', v: fase});
      ultFase = fase;
    }
    if (s && s.estado !== ultEst) {
      window.__rec.ev.push({t: Math.round(agora - window.__rec.t0), tipo: 'estado',
        v: s.estado, v_m_s: s.carro && Math.round((s.carro.v||0)*100)/100,
        rpm: s.carro && Math.round(s.carro.rpm||0), marcha: s.carro && s.carro.marcha});
      ultEst = s.estado;
    }
  }
  requestAnimationFrame(loop);
  return 'ok';
}
"""

async def um(pg, carro):
    u = f"{BASE}?carro={carro}&pista=rota66&auto=1&leve=1"
    erros = []
    pg.on("pageerror", lambda e: erros.append("JS:" + str(e)[:140]))
    await pg.add_init_script("""
      window.__t0 = Date.now();
      window.addEventListener('load', () => { window.__loadMs = Date.now() - window.__t0; });
    """)
    await pg.goto(u, wait_until="domcontentloaded", timeout=45000)
    await pg.wait_for_function("() => !!(window.__jogo && window.__jogo.estado)", timeout=30000)
    print(f"{carro}: __jogo vivo, instalando gravador")
    await pg.evaluate(REC)
    await pg.evaluate("() => { const c = document.querySelector('canvas'); if (c) c.click(); }")
    await asyncio.sleep(0.3)
    await pg.keyboard.down("Space")
    await asyncio.sleep(40)
    await pg.keyboard.up("Space")
    rec = await pg.evaluate("() => window.__rec")
    print(f"  frames={rec['frames']} fps~={rec['fps'][:12]}")
    for e in rec["ev"]:
        print("   ", e)
    print("  erros:", erros[:4])

async def main():
    carros = sys.argv[1].split(",") if len(sys.argv) > 1 else ["ferrari"]
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--disable-gpu-vsync", "--use-gl=swiftshader"])
        for c in carros:
            pg = await br.new_page(viewport={"width": 1100, "height": 620})
            try:
                await um(pg, c)
            except Exception as e:
                print(f"{c}: FALHOU {type(e).__name__} {str(e)[:160]}")
            await pg.close()
        await br.close()

asyncio.run(main())
