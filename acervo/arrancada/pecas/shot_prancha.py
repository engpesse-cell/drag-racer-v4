import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1]
OUT = sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1680
H = int(sys.argv[4]) if len(sys.argv) > 4 else 1000

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader",
                                "--enable-unsafe-swiftshader", "--no-sandbox"])
    pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
    pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:200]))
    pg.goto(URL, wait_until="load", timeout=60000)
    ok = aros = 0
    for _ in range(100):
        pg.wait_for_timeout(500)
        ok = pg.evaluate("window.__ok||0")
        aros = pg.evaluate("window.__aros||0")
        if ok >= 7 and aros >= 7:
            break
    pg.evaluate("window.__para = true")
    pg.wait_for_timeout(300)
    pg.evaluate("window.__quadro(1.2)")
    pg.wait_for_timeout(600)
    print("ok", ok, "aros", aros)
    print("resumo", pg.evaluate("JSON.stringify(window.__resumo())"))
    pg.screenshot(path=OUT, timeout=120000, animations="disabled")
    b.close()
print("PNG", OUT)
