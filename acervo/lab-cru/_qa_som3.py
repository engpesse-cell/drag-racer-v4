import asyncio, json
from playwright.async_api import async_playwright

PAGINAS = [
    ("lab inercia", "https://bancada.listerfy.com.br/_lab-inercia/?qa=som3"),
    ("raiz (cru lab)", "https://bancada.listerfy.com.br/?qa=som3"),
    ("app bancada", "https://bancada.listerfy.com.br/index-app.html?qa=som3"),
]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for nome, url in PAGINAS:
            pg = await b.new_page(viewport={"width": 1400, "height": 900})
            logs = []
            pg.on("console", lambda m: logs.append(m.type + ": " + m.text[:180]))
            pg.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)[:180]))
            reqs = {}
            def on_resp(r):
                if any(k in r.url for k in ("engine_sim", ".mr", "worklet")):
                    reqs[r.url.split("/")[-1][:40]] = str(r.status) + "/" + str(r.headers.get("content-length", "?"))
            pg.on("response", on_resp)
            try:
                await pg.goto(url, wait_until="load", timeout=45000)
            except Exception as e:
                print(nome, "ERRO ao abrir", str(e)[:120]); await pg.close(); continue
            await pg.wait_for_timeout(6000)
            # tenta todo controle de som que existir
            for sel in ["#bt-som", "#somBtn", "#soundBtn", "#ignBtn", "[data-som]", "#bt-ligar"]:
                try:
                    el = await pg.query_selector(sel)
                    if el:
                        await el.click(); logs.append("clique " + sel); break
                except Exception:
                    pass
            await pg.keyboard.press("Space")
            await pg.wait_for_timeout(6000)
            info = await pg.evaluate("""() => ({
                title: document.title,
                ua: navigator.userAgent.slice(0, 80),
                audioctx: (window.__ctxAudio && window.__ctxAudio.state) || null,
                motorlab: window.MotorLab ? MotorLab.estado() : null,
                wasm: (function(){ try { return typeof WebAssembly === 'object'; } catch(e){ return String(e); } })(),
                blocos: window.__lab && window.__lab.som ? window.__lab.som : null
            })""")
            print("=====", nome)
            print(json.dumps(info, ensure_ascii=False))
            print("assets:", json.dumps(reqs, ensure_ascii=False)[:300])
            print("logs:", json.dumps([l for l in logs if any(k in l.lower() for k in ("erro","error","falhou","failed","warn"))][:6], ensure_ascii=False))
            await pg.close()
        await b.close()
asyncio.run(main())
