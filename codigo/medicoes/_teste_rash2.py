import json, sys
from playwright.sync_api import sync_playwright

U = "https://bancada.listerfy.com.br/jogo.html?moto=1&auto=1"
P = "()=>{const e=window.MOTO4.estado();const l=window.MOTO4.lane();const p=window.BRIGA.prova();return {kmh:Math.round(l.kmh),emp:l.empina,lean:l.lean,riv:p.rivais,it:p.itens,pt:p.pontos,arma:p.arma,nit:p.nitro}}"

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(U, wait_until="load", timeout=90000)
    pg.wait_for_function("()=>!!window.BRIGA", timeout=60000)
    pg.wait_for_timeout(1500)
    try:
        pg.eval_on_selector_all("button", "bs=>{for(const x of bs){if(/COME/i.test(x.textContent)) x.click()}}")
    except Exception as e:
        print("clique:", e)
    pg.wait_for_timeout(800)
    pg.keyboard.down("w")
    emp = []
    for i in range(12):
        pg.wait_for_timeout(500)
        emp.append(pg.evaluate(P))
    pg.keyboard.up("w")
    print("EMPINADA", [(s["kmh"], s["emp"]) for s in emp])
    pg.wait_for_timeout(2500)
    print("RIVAIS", pg.evaluate(P)["riv"])
    for i in range(6):
        pg.keyboard.press("d" if i % 2 == 0 else "a")
        pg.wait_for_timeout(450)
        r = pg.evaluate(P)
        print("GOLPE", i, r["kmh"], r["riv"], "pontos", r["pt"], "arma", r["arma"])
    pg.screenshot(path="/root/arrancada/_r_pov.png")
    print("FIM", pg.evaluate(P))
    b.close()
