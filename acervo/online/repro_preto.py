"""Repro do retangulo preto no lado do rival: 3 prints em momentos diferentes."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")


def entra(ctx, nick):
    p = ctx.new_page()
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(7000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(4500)
    p.evaluate("(n) => { const e=document.getElementById('moNick'); if(e) e.value=n;"
               " const b=document.getElementById('moEntrar'); if(b) b.click(); }", nick)
    p.wait_for_timeout(4000)
    return p


with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    A = entra(br.new_context(viewport={"width": 1280, "height": 720}), "CLEITON")
    B = entra(br.new_context(viewport={"width": 1280, "height": 720}), "RENATO")
    A.evaluate("() => { const rs=document.querySelectorAll('#moLista .moP'); if(rs.length) rs[0].click(); }")
    B.wait_for_timeout(3000)
    B.evaluate("() => { const b=document.getElementById('moAceita'); if(b) b.click(); }")
    A.wait_for_timeout(2000)
    A.keyboard.down("w")
    for i in range(3):
        A.wait_for_timeout(2500)
        B.screenshot(path="/tmp/repro_b%d.png" % i)
        A.screenshot(path="/tmp/repro_a%d.png" % i)
        ea = A.evaluate("() => window.MOTO4.estado()")
        print("b%d: A kmh=%.0f dist=%.0f" % (i, ea.get("kmh") or 0, ea.get("dist") or 0))
    A.keyboard.up("w")
    br.close()
