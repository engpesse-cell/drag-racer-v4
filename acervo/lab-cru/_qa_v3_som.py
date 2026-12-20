import asyncio, json, time
from playwright.async_api import async_playwright

URL = "https://bancada.listerfy.com.br/_lab-inercia/?qa=v3som"
LOG = open("/root/lab-cru/_qa_v3_som.log", "w", buffering=1)

def log(*a):
    print(*a, file=LOG, flush=True)

async def main():
    out = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        pg.set_default_timeout(60000)
        pg.on("pageerror", lambda e: log("PAGEERROR:", str(e)[:160]))
        t0 = time.time()
        await pg.goto(URL, wait_until="domcontentloaded", timeout=120000)
        await pg.wait_for_timeout(1500)
        await pg.mouse.click(640, 400)
        pronto = False
        for i in range(60):
            e = await pg.evaluate("()=>window.MotorLab ? MotorLab.estado() : null")
            if e and e.get("pronto"):
                pronto = True
                break
            await pg.wait_for_timeout(1000)
        e = await pg.evaluate("()=>MotorLab.estado()")
        log("pronto em %.0fs" % (time.time() - t0))
        log("CALIBRACAO:", json.dumps({
            "dinamicaHz": e.get("dinamicaHz"), "calibrada": e.get("dinamicaCalibrada"),
            "orcamentoPct": e.get("orcamentoPct"), "custoMs": e.get("custoMs"),
            "bloco": e.get("blocoMotor"), "durBlocoMs": e.get("durBlocoMs"),
            "ctx": e.get("ctx"), "passos": (e.get("diag") or {}).get("calibracao")}, ensure_ascii=False))
        out["calibracao"] = {"dinamicaHz": e.get("dinamicaHz"), "orcamentoPct": e.get("orcamentoPct"),
                             "custoMs": e.get("custoMs"), "escada": (e.get("diag") or {}).get("calibracao")}

        # ---- CORRIDA: 18 s com o acelerador no fundo (ESPAÇO), coletando a cada 2 s
        await pg.keyboard.down("Space")
        serie = []
        for i in range(9):
            await pg.wait_for_timeout(2000)
            s = await pg.evaluate("()=>MotorLab.estado()")
            st = s.get("stats") or {}
            linha = {"t": 2 * (i + 1), "queued": s.get("queued"), "rpm": s.get("rpmSim"),
                     "blocos": s.get("blocos"), "ms": s.get("msBlock"), "orcamento": s.get("orcamentoPct"),
                     "dinamica": s.get("dinamicaHz"), "recebidos": st.get("recebidos"),
                     "tocados": st.get("played"), "descartados": st.get("descartados"),
                     "emendas": st.get("emendas"), "fomes": s.get("underruns"),
                     "nivel": round(st.get("level") or 0, 4), "nCortes": s.get("nCortes")}
            serie.append(linha)
            log("corrida", linha)
        await pg.keyboard.up("Space")
        await pg.wait_for_timeout(1500)
        s = await pg.evaluate("()=>MotorLab.estado()")
        st = s.get("stats") or {}
        out["final"] = {"recebidos": st.get("recebidos"), "tocados": st.get("played"),
                        "descartados": st.get("descartados"), "emendas": st.get("emendas"),
                        "fomes": s.get("underruns"), "nivel": st.get("level"),
                        "queued": s.get("queued"), "blocos": s.get("blocos"),
                        "ms": s.get("msBlock"), "orcamento": s.get("orcamentoPct"),
                        "dinamica": s.get("dinamicaHz"), "ctx": s.get("ctx")}
        out["serie"] = serie
        log("FINAL:", json.dumps(out["final"], ensure_ascii=False))
        json.dump(out, open("/root/lab-cru/_qa_v3_som.json", "w"), indent=1)
        await b.close()

asyncio.run(main())
