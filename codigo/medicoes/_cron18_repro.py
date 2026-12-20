import sys, time, json
from playwright.sync_api import sync_playwright

engine = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/27.2 Safari/605.1.15")

console, erros = [], []

with sync_playwright() as p:
    b = getattr(p, engine).launch()
    ctx = b.new_context(user_agent=UA, viewport={'width': 1440, 'height': 900}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on('console', lambda m: console.append((round(time.time() - t0, 2), m.type, m.text[:300])))
    pg.on('pageerror', lambda e: erros.append((round(time.time() - t0, 2), str(e)[:400])))
    t0 = time.time()
    try:
        pg.goto('https://bancada.listerfy.com.br/', wait_until='domcontentloaded', timeout=30000)
    except Exception as e:
        print("GOTO FALHOU:", e)
    print("DCL em %.2fs" % (time.time() - t0))
    for i in range(1, 13):
        time.sleep(1)
        try:
            st = pg.evaluate("""() => ({
                three: typeof THREE, jogo: typeof window.__jogo, Jogo: typeof window.Jogo,
                HUB: typeof window.HUB, tela: (document.querySelector('.tela.ativa')||{}).dataset? (document.querySelector('.tela.ativa')||{}).dataset.tela : null,
                scripts: [...document.scripts].map(s=>s.src.split('/').pop()).filter(Boolean)
            })""")
        except Exception as e:
            st = {'erro': str(e)[:120]}
        print(i, "s", json.dumps(st)[:400])
    print("=== pageerror ===")
    for t, e in erros: print(" ", t, "s", e)
    print("=== console (erro/warn) ===")
    for t, ty, m in console:
        if ty in ('error', 'warning'): print(" ", t, ty, m)
    print("=== console total:", len(console), "===")
    b.close()
