from playwright.sync_api import sync_playwright
U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1200)
    pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    pg.wait_for_timeout(1200)
    print("HUD", pg.evaluate("()=>{const d=document.getElementById('brgHud');if(!d)return 'nao existe';const r=d.getBoundingClientRect();return {disp:d.style.display,vis:r.width+'x'+r.height,txt:d.textContent.replace(/\\s+/g,' '),z:d.style.zIndex}}"))
    print("ABERTO", pg.evaluate("()=>{try{return window.MOTO4.estado().aberto}catch(e){return String(e)}}"))
    b.close()
