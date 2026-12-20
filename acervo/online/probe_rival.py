"""Probe no lado do RIVAL (B) durante o duelo: quem cobre a tela."""
import json, os
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")
PROBE = open("/root/bancada-online/probe_cena.py").read().split('PROBE = """')[1].split('"""')[0]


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
    A.wait_for_timeout(3000)

    r = B.evaluate(PROBE)
    print("B camera:", r["cam"])
    for o in r["perto"]:
        if o["sz"][0] * o["sz"][1] * o["sz"][2] > 2 or o["d"] < 3:
            print(o)
    print("B estado:", json.dumps(B.evaluate("() => ({queda: window.MOTO4.estado().queda, rival: window.MOTO4.estado().rival})")))

    # esconde o grupo do rival e ve se o preto some
    B.evaluate("() => window.MOTO4.setRival(null)")
    B.wait_for_timeout(800)
    B.screenshot(path="/tmp/b_sem_rival.png")
    A.keyboard.up("w")
    br.close()
