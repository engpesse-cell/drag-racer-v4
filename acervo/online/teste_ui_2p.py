"""Prova no NAVEGADOR (2 contextos): Cleiton e Renato entram no MODO MOTO, se acham
online, um convida o outro, o outro aceita e os dois caem na mesma sala."""
import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get("PAG", "https://bancada.listerfy.com.br/antigo.html")


def entra(ctx, nick):
    p = ctx.new_page()
    logs = []
    p.on("console", lambda m: logs.append(m.text[:180]))
    p.on("pageerror", lambda e: logs.append("ERRO: " + str(e)[:180]))
    p.goto(URL, wait_until="domcontentloaded", timeout=60000)
    p.wait_for_timeout(7000)
    btn = p.query_selector("text=MODO MOTO")
    if not btn:
        return {"p": p, "logs": logs, "moto": None, "on": None, "erro": "sem botao"}
    btn.click()
    p.wait_for_timeout(4500)
    moto = p.evaluate("() => window.MOTO4 && window.MOTO4.estado ? window.MOTO4.estado() : null")
    p.evaluate(
        "(n) => { const e=document.getElementById('moNick'); if(e) e.value=n;"
        " const b=document.getElementById('moEntrar'); if(b) b.click(); }",
        nick,
    )
    p.wait_for_timeout(4000)
    on = p.evaluate("() => window.MOTO_ONLINE && window.MOTO_ONLINE.estado ? window.MOTO_ONLINE.estado() : null")
    return {"p": p, "logs": logs, "moto": moto, "on": on}


def resumo(r):
    m = r.get("moto") or {}
    o = r.get("on") or {}
    print("moto: aberto=%s kmh=%s marcha=%s rpm=%s som=%s" % (
        m.get("aberto"), round(m.get("kmh") or 0, 1), m.get("marcha"), round(m.get("rpm") or 0), m.get("som")))
    pil = o.get("pilotos") or []
    nomes = [x.get("nick") if isinstance(x, dict) else x for x in pil]
    print("online: conectado=%s estado=%s id=%s pilotos=%s sala=%s" % (
        o.get("conectado"), o.get("estado"), o.get("id"), nomes, o.get("sala")))
    print("  hist: " + " / ".join(str(x.get("txt") if isinstance(x, dict) else x) for x in (o.get("log") or [])))


with sync_playwright() as pw:
    br = pw.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
    ctxA = br.new_context(viewport={"width": 1280, "height": 720})
    ctxB = br.new_context(viewport={"width": 1280, "height": 720})
    A = entra(ctxA, "CLEITON")
    B = entra(ctxB, "RENATO")
    print("== A (Cleiton) =="); resumo(A)
    print("== B (Renato) ==\n"); resumo(B)
    if not A.get("erro") and not B.get("erro"):
        alvo = A["p"].evaluate(
            "() => { const rs=document.querySelectorAll('#moLista .moP');"
            " if(!rs.length) return null; const id=rs[0].getAttribute('data-id');"
            " rs[0].click(); return id; }")
        print("A clicou no piloto: %s" % alvo)
        B["p"].wait_for_timeout(3000)
        aceitou = B["p"].evaluate(
            "() => { const b=document.getElementById('moAceita');"
            " const vis = b && b.offsetParent !== null; if(vis) b.click();"
            " return {existe: !!b, visivel: !!vis}; }")
        print("B aceita: %s" % aceitou)
        A["p"].wait_for_timeout(6000)
        fa = A["p"].evaluate("() => window.MOTO_ONLINE.estado()")
        fb = B["p"].evaluate("() => window.MOTO_ONLINE.estado()")
        print("A depois: sala=%s corrida=%s rival=%s" % (fa.get("sala"), fa.get("corrida"), fa.get("rival")))
        print("B depois: sala=%s corrida=%s rival=%s" % (fb.get("sala"), fb.get("corrida"), fb.get("rival")))
        ok = fa.get("sala") and fb.get("sala") and fa.get("sala") == fb.get("sala")
        print("SALA COMUM: %s" % ("SIM" if ok else "NAO"))
    A["p"].screenshot(path="/tmp/mp_cleiton.png")
    B["p"].screenshot(path="/tmp/mp_renato.png")
    print("LOG A: " + " | ".join(A["logs"][-6:]))
    print("LOG B: " + " | ".join(B["logs"][-6:]))
    br.close()
