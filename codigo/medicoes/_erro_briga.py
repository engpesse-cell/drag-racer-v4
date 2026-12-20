from playwright.sync_api import sync_playwright
U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)[:400]))
    pg.on("console", lambda m: erros.append("LOG:" + m.text[:200]) if m.type == "error" else None)
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(2000)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(3000)
    print("ERROS", erros[:6])
    b.close()
