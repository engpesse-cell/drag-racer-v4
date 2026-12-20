#!/usr/bin/env python3
"""QA do beta 1 — percorre telas e carros do dominio mae, mede e reporta.
Uso: python3 qa_beta1.py [--carros ferrari,busa] [--so-telas]
Saida: /root/bancada-online/qa/beta1_<ts>.json + resumo no stdout.
"""
import asyncio, json, sys, time, os
from playwright.async_api import async_playwright

BASE = "https://bancada.listerfy.com.br"
OUT = "/root/bancada-online/qa"
CARROS = ["ferrari", "busa", "corvette", "corsa16", "ej22b"]
PISTAS = ["rota66"]

erros_globais = []


def novo_registro(url):
    return {"url": url, "console_erros": [], "console_avisos": [], "http_falhas": [],
            "js_erros": [], "medidas": {}, "ok": False, "motivo": ""}


def prende(pg, reg):
    def on_console(m):
        t = m.text
        if m.type == "error":
            reg["console_erros"].append(t[:300])
        elif m.type == "warning":
            reg["console_avisos"].append(t[:200])
    pg.on("console", on_console)
    pg.on("pageerror", lambda e: reg["js_erros"].append(str(e)[:300]))
    def on_resp(r):
        try:
            if r.status >= 400:
                reg["http_falhas"].append("%s %s" % (r.status, r.url[-110:]))
        except Exception:
            pass
    pg.on("response", on_resp)


async def abre(ctx, url, reg, espera_ms=25000):
    pg = await ctx.new_page()
    prende(pg, reg)
    t0 = time.time()
    try:
        await pg.goto(url, wait_until="domcontentloaded", timeout=espera_ms)
    except Exception as e:
        reg["motivo"] = "goto falhou: %s" % str(e)[:160]
        return pg
    reg["medidas"]["goto_s"] = round(time.time() - t0, 2)
    return pg


async def tela_principal(ctx):
    reg = novo_registro(BASE + "/")
    pg = await abre(ctx, BASE + "/", reg)
    await pg.wait_for_timeout(4000)
    reg["medidas"]["titulo"] = await pg.title()
    # botoes visiveis
    bs = await pg.evaluate("""() => [...document.querySelectorAll('button,a[role=button],.bt,[class*=bt-]')]
        .filter(e => { const r = e.getBoundingClientRect(); return r.width>0 && r.height>0 })
        .slice(0, 40).map(e => ({txt: (e.innerText||e.id||'').trim().slice(0,40), id: e.id||'', cls: (e.className||'').toString().slice(0,40)}))""")
    reg["medidas"]["botoes_visiveis"] = len(bs)
    reg["medidas"]["botoes"] = bs
    reg["ok"] = len(reg["js_erros"]) == 0
    if not reg["ok"]:
        reg["motivo"] = "erro js"
    try:
        await pg.screenshot(path=OUT + "/tela_principal.png", timeout=60000)
        reg["medidas"]["screenshot"] = "tela_principal.png"
    except Exception as e:
        reg["medidas"]["screenshot"] = "falhou: %s" % str(e)[:80]
    await pg.close()
    return reg


async def corrida(ctx, carro, pista):
    url = "%s/antigo.html?carro=%s&pista=%s&auto=1" % (BASE, carro, pista)
    reg = novo_registro(url)
    reg["carro"] = carro
    pg = await abre(ctx, url, reg, 45000)
    # espera o estado existir
    ok_estado = False
    for _ in range(60):
        try:
            est = await pg.evaluate("() => { const j = window.__jogo; if (!j || !j.estado) return null; const e = j.estado(); return e && e.carro ? e : null; }")
        except Exception:
            est = None
        if est:
            ok_estado = True
            reg["medidas"]["estado_0"] = est
            break
        await pg.wait_for_timeout(1000)
    reg["medidas"]["estado_montou"] = ok_estado
    if not ok_estado:
        reg["motivo"] = "estado nao montou"
        await pg.close()
        return reg
    # segura acelerador 6 s e mede
    try:
        await pg.keyboard.down("Space")
        await pg.wait_for_timeout(6000)
        await pg.keyboard.up("Space")
        est2 = await pg.evaluate("() => { const e = window.__jogo.estado(); return {carro: e.carro, estado: e.estado, fase: e.fase, tempo: e.tempo}; }")
        reg["medidas"]["estado_6s"] = est2
        c = est2.get("carro") or {}
        reg["medidas"]["andou_m"] = round(float(c.get("x") or 0), 2)
        reg["medidas"]["rpm"] = round(float(c.get("rpm") or 0))
        reg["medidas"]["marcha"] = c.get("marcha")
        reg["ok"] = (reg["medidas"]["andou_m"] > 5) and len(reg["js_erros"]) == 0
        if not reg["ok"]:
            reg["motivo"] = "nao andou (%.1f m)" % reg["medidas"]["andou_m"]
    except Exception as e:
        reg["motivo"] = "erro ao medir: %s" % str(e)[:140]
    try:
        await pg.screenshot(path="%s/corrida_%s.png" % (OUT, carro), timeout=45000)
    except Exception as e:
        reg["medidas"]["screenshot"] = "falhou"
    await pg.close()
    return reg


async def main():
    os.makedirs(OUT, exist_ok=True)
    ts = time.strftime("%Y%m%d_%H%M%S")
    carros = CARROS
    for a in sys.argv[1:]:
        if a.startswith("--carros="):
            carros = a.split("=", 1)[1].split(",")
    res = {"quando": ts, "telas": [], "corridas": []}
    async with async_playwright() as p:
        br = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--disable-dev-shm-usage"])
        ctx = await br.new_context(viewport={"width": 1280, "height": 720}, ignore_https_errors=True)
        try:
            res["telas"].append(await tela_principal(ctx))
        except Exception as e:
            res["telas"].append({"url": BASE + "/", "ok": False, "motivo": "excecao: %s" % str(e)[:150]})
        for c in carros:
            for pi in PISTAS:
                try:
                    res["corridas"].append(await corrida(ctx, c, pi))
                except Exception as e:
                    res["corridas"].append({"carro": c, "pista": pi, "ok": False, "motivo": "excecao: %s" % str(e)[:150]})
        await br.close()
    path = "%s/beta1_%s.json" % (OUT, ts)
    json.dump(res, open(path, "w"), indent=1)
    # resumo
    print("== TELAS ==")
    for t in res["telas"]:
        print(" %-45s ok=%s js=%d http=%d %s" % (t.get("url", "")[-45:], t.get("ok"), len(t.get("js_erros", [])),
                                                 len(t.get("http_falhas", [])), t.get("motivo", "")))
    print("== CORRIDAS ==")
    for c in res["corridas"]:
        m = c.get("medidas", {})
        print(" %-10s ok=%-5s andou=%-8s rpm=%-6s marcha=%-4s js=%d http=%d %s" % (
            c.get("carro"), c.get("ok"), m.get("andou_m"), m.get("rpm"), m.get("marcha"),
            len(c.get("js_erros", [])), len(c.get("http_falhas", [])), c.get("motivo", "")))
        for e in c.get("js_erros", [])[:3]:
            print("    JS:", e)
        for e in c.get("http_falhas", [])[:3]:
            print("    HTTP:", e)
    print("arquivo:", path)


asyncio.run(main())
