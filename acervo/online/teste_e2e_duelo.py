"""E2E do duelo: 2 navegadores, convite, aceite, largada e A acelerando de verdade.
Prova o que o Cleiton vai fazer com o Renato: sala comum + rival andando na tela."""
import json, os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")


def entra(ctx, nick):
    p = ctx.new_page()
    p.on("pageerror", lambda e: print("ERRO %s: %s" % (nick, str(e)[:150])))
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(7000)
    p.click("text=MODO MOTO")
    p.wait_for_timeout(4500)
    p.evaluate(
        "(n) => { const e=document.getElementById('moNick'); if(e) e.value=n;"
        " const b=document.getElementById('moEntrar'); if(b) b.click(); }", nick)
    p.wait_for_timeout(4500)
    return p


def m4(p):
    return p.evaluate("() => window.MOTO4.estado()") or {}


with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    ctxA = br.new_context(viewport={"width": 1280, "height": 720})
    ctxB = br.new_context(viewport={"width": 1280, "height": 720})
    A = entra(ctxA, "CLEITON")
    B = entra(ctxB, "RENATO")

    onA = A.evaluate("() => window.MOTO_ONLINE.estado()")
    onB = B.evaluate("() => window.MOTO_ONLINE.estado()")
    print("A: id=%s presenca=%s" % (onA["id"], onA["pilotos"]))
    print("B: id=%s presenca=%s" % (onB["id"], onB["pilotos"]))

    alvo = A.evaluate("() => { const rs=document.querySelectorAll('#moLista .moP');"
                      " if(!rs.length) return null; const id=rs[0].getAttribute('data-id');"
                      " rs[0].click(); return id; }")
    print("A convida: %s" % alvo)
    B.wait_for_timeout(3000)
    print("B aceita: %s" % B.evaluate("() => { const b=document.getElementById('moAceita');"
                                     " const v = b && b.offsetParent !== null; if(v) b.click(); return !!v; }"))
    A.wait_for_timeout(2500)

    sa, sb = A.evaluate("() => window.MOTO_ONLINE.estado()"), B.evaluate("() => window.MOTO_ONLINE.estado()")
    print("sala A=%s  sala B=%s" % (sa["sala"], sb["sala"]))

    # segura o acelerador no A e espera a contagem
    A.keyboard.down("w")
    print("A acelerando (w pressionado)...")
    amostras = []
    for i in range(10):
        A.wait_for_timeout(1200)
        ea, eb = m4(A), m4(B)
        rv = (eb.get("rival") or {})
        amostras.append((round(ea.get("kmh") or 0, 1), round(ea.get("rpm") or 0),
                         round(ea.get("dist") or 0, 1), round(rv.get("dist") or 0, 1),
                         ea.get("marcha")))
        print("  t=%4.1fs  A: kmh=%6.1f marcha=%s dist=%7.1f | B ve rival dist=%7.1f" % (
            1.2 * (i + 1), amostras[-1][0], amostras[-1][4], amostras[-1][2], amostras[-1][3]))
    A.keyboard.up("w")

    ea, eb = m4(A), m4(B)
    print("\nA final: kmh=%.1f dist=%.1f marcha=%s corrida=%s" % (
        ea.get("kmh") or 0, ea.get("dist") or 0, ea.get("marcha"), bool(ea.get("corrida"))))
    print("B final: rival=%s" % json.dumps(eb.get("rival")))
    ok = (sa["sala"] == sb["sala"] and sa["sala"]) and (amostras[-1][2] > 50) and (amostras[-1][3] > 0)
    print("DUELO E2E: %s" % ("OK" if ok else "FALHOU"))
    A.screenshot(path="/tmp/duelo_cleiton.png")
    B.screenshot(path="/tmp/duelo_renato.png")
    br.close()
