#!/usr/bin/env python3
# mede_orcamento_cena.py — ORÇAMENTO DE CENA da ARRANCADA (cargo: motor/palco)
#
# Método (determinístico): faz UM render controlado com a MESMA câmera e a MESMA cena do
# jogo (window.__renderer/__camera/__cena, expostos para QA), congelando o mapa de sombra
# para o quadro ser sempre o mesmo passe principal. Para atribuir custo, esconde UM filho
# direto da cena por vez e refaz o render — o delta é o custo daquela parte.
#
# Também lê a linha de tempo do boot (etapa() faz console.log('[BOOT] ...')) e conta as
# operações de CanvasRenderingContext2D dentro da janela de Pista.monta().
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8899/index.html"

INSTRUMENTO = """
(() => {
  window.__c2d = { n: 0, por: {} };
  const P = CanvasRenderingContext2D.prototype;
  ['fillRect','clearRect','strokeRect','fillText','strokeText','drawImage','fill','stroke',
   'beginPath','moveTo','lineTo','arc','rect','ellipse','quadraticCurveTo','bezierCurveTo',
   'createLinearGradient','createRadialGradient','putImageData','getImageData','clip']
   .forEach(k => { const o = P[k]; if (!o) return;
     P[k] = function(...a){ window.__c2d.n++; window.__c2d.por[k]=(window.__c2d.por[k]||0)+1; return o.apply(this,a); };
   });
  window.__bootLog = [];
  const log = console.log;
  console.log = function(...a) {
    try {
      const s = String(a[0] || '');
      if (s.indexOf('[BOOT]') === 0)
        window.__bootLog.push({ nome: s.replace('[BOOT] ','').trim(), t:+performance.now().toFixed(1), ops: window.__c2d.n });
    } catch (e) {}
    return log.apply(console, a);
  };
})();
"""

MEDE = """() => {
  const R = window.__renderer, S = window.__cena, C = window.__camera;
  if (!R || !S || !C) return { erro: 'sem renderer/cena/camera' };
  R.shadowMap.autoUpdate = false;
  R.shadowMap.needsUpdate = false;
  const soma = () => { R.info.reset(); R.render(S, C);
                       return { c: R.info.render.calls, t: R.info.render.triangles }; };
  const base = soma();
  const nome = o => (o.type || '?') + (o.isLight ? '[luz]' : '') + (o.isInstancedMesh ? '[inst]' : '')
                    + (o.isMesh ? '[mesh]' : '') + (o.isGroup ? '[grupo]' : '') + (o.isSprite ? '[sprite]' : '');
  const filhos = S.children.map((o, i) => ({ i, nome: nome(o), vis: o.visible !== false }));
  const partes = [];
  S.children.forEach((o, i) => {
    if (o.visible === false) return;
    o.visible = false;
    const s = soma();
    o.visible = true;
    partes.push({ i, nome: nome(o), calls: base.c - s.c, tri: base.t - s.t });
  });
  // plateia (blocos instanciados) dentro do cenário
  const blocos = (window.Pista && window.Pista.plateiaBlocos) || [];
  let pla = null;
  if (blocos.length) {
    blocos.forEach(b => b.visible = false);
    const s = soma();
    blocos.forEach(b => b.visible = true);
    pla = { calls: base.c - s.c, tri: base.t - s.t, blocos: blocos.length };
  }
  const sobra = soma();
  return { base, filhos, partes, plateia: pla, conferencia: sobra,
           sombraLigada: R.shadowMap.enabled, pixelRatio: R.getPixelRatio(),
           teto: [R.domElement.width, R.domElement.height] };
}"""

async def main():
    out = {"url": URL}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                          "--ignore-gpu-blocklist", "--disable-dev-shm-usage"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await ctx.add_init_script(INSTRUMENTO)
        pg = await ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        await pg.goto(URL, wait_until="load", timeout=60000)
        await pg.evaluate("() => { window.__pediuJogo = true; if (window.Jogo) window.Jogo.carrega(); }")
        for _ in range(200):
            if await pg.evaluate("() => !!(window.__renderer && window.__cena && window.__camera && window.__jogo)"):
                break
            await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(4000)

        log = await pg.evaluate("() => window.__bootLog")
        out["boot"] = log
        m = {d["nome"]: d for d in log}
        def custo(a, z):
            return None if (a not in m or z not in m) else {
                "ms": round(m[z]["t"] - m[a]["t"], 1), "opsCanvas": m[z]["ops"] - m[a]["ops"]}
        out["custo"] = {
            "Pista.monta": custo("Pista.monta inicio", "Pista.monta fim"),
            "montaCena_total": custo("montaCena inicio", "montaCena fim"),
            "boot_ate_loop_ms": round((m.get("loop inicio") or {}).get("t", 0), 1),
            "opsCanvas_total": (m.get("loop inicio") or {}).get("ops"),
        }
        out["medida"] = await pg.evaluate(MEDE)
        out["plateia_info"] = await pg.evaluate("() => window.Pista.plateia")
        out["erros"] = erros
        await b.close()
    print(json.dumps(out, ensure_ascii=False, indent=1))

asyncio.run(main())
