"""Acha o objeto do paredao preto escondendo um filho da cena por vez."""
import os
from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")
IMG = "/tmp/topo.png"
REGIAO = (600, 20, 1200, 260)


def brilho(caminho):
    im = Image.open(caminho).convert("L")
    return sum(im.getdata()) / (im.width * im.height)


CLIP = {"x": REGIAO[0], "y": REGIAO[1], "width": REGIAO[2] - REGIAO[0], "height": REGIAO[3] - REGIAO[1]}


with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    p = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(7000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(5000)
    p.screenshot(path=IMG, clip=CLIP)
    base = brilho(IMG)
    print("base brilho = %.1f" % base)

    n = p.evaluate("() => window.MOTO4.cena().children.length")
    print("filhos da cena:", n)
    for i in range(n):
        info = p.evaluate(
            """(i) => { const c = window.MOTO4.cena().children[i];
                 return {nome: c.name || '-', tipo: c.type,
                         filhos: (c.children||[]).length,
                         x: +c.position.x.toFixed(1), y: +c.position.y.toFixed(1), z: +c.position.z.toFixed(1)}; }""",
            i,
        )
        p.evaluate("(i) => { window.MOTO4.cena().children[i].visible = false; }", i)
        p.wait_for_timeout(180)
        p.screenshot(path=IMG, clip=CLIP)
        b = brilho(IMG)
        p.evaluate("(i) => { window.MOTO4.cena().children[i].visible = true; }", i)
        marca = "  <<< ERA ISSO" if b > base + 25 else ""
        print(i, info, "brilho=%.1f" % b, marca)
    br.close()
