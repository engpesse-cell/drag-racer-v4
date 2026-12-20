import sys, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://bancada.listerfy.com.br/"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--mute-audio"])
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    logs = []
    pg.on("console", lambda m: logs.append(m.text[:160]))
    pg.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)[:160]))
    pg.goto(URL, wait_until="load", timeout=90000)
    t0 = time.time()
    for i in range(30):
        time.sleep(3)
        et = pg.evaluate("() => window.__bootEtapa || null")
        jg = pg.evaluate("() => !!(window.__jogo) ")
        print("%5.1fs etapa=%r __jogo=%s" % (time.time() - t0, et, jg), flush=True)
        if jg:
            break
    print("--- console ---")
    for l in logs[-25:]:
        print("  ", l)
    b.close()
