import asyncio, json, time
from playwright.async_api import async_playwright

URL="https://bancada.listerfy.com.br/"
logs=[]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        pg.on("console", lambda m: logs.append(("console:"+m.type, m.text[:200])))
        pg.on("pageerror", lambda e: logs.append(("pageerror", str(e)[:200])))
        t0=time.time()
        try:
            await pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
        except Exception as e:
            print("GOTO FAIL", e)
        await pg.wait_for_timeout(4000)
        # estado inicial
        st=await pg.evaluate("()=>({three: typeof THREE, jogo: typeof __jogo, txt: document.body.innerText.slice(0,200)})")
        print("APOS LOAD:", json.dumps(st, ensure_ascii=False)[:400])
        # clicar ENTRAR
        for sel in ['button.hb-bt:has-text("ENTRAR")','.hb-bt']:
            try:
                await pg.click(sel, timeout=4000); break
            except Exception: pass
        await pg.wait_for_timeout(1500)
        # abrir Pista / pre-corrida
        for txt in ["Pista","LARGAR"]:
            try:
                await pg.click(f'button.hb-bt:has-text("{txt}")', timeout=4000)
                await pg.wait_for_timeout(1500)
            except Exception as e:
                logs.append(("clickfail", txt+": "+str(e)[:80]))
        # LARGAR definitivo
        try:
            await pg.click('button.hb-largar, button.hb-bt.hb-largar', timeout=5000)
        except Exception as e:
            logs.append(("clickfail","largar: "+str(e)[:80]))
        # correr e medir 12s
        samples=[]
        for i in range(12):
            await pg.wait_for_timeout(1000)
            s=await pg.evaluate("()=>({hud:(document.body.innerText.match(/[0-9.]+s/)||[''])[0], kmh:(document.body.innerText.match(/([0-9.]+)km\\/h/)||['',''])[1], corpo:document.body.className})")
            samples.append(s)
        print("AMOSTRAS:", json.dumps(samples[-4:], ensure_ascii=False))
        # acionar resultado/correr de novo
        try:
            await pg.click('#res-denovo', timeout=2500)
            await pg.wait_for_timeout(1200)
        except Exception:
            logs.append(("info","sem botao res-denovo ainda"))
        print("TOTAL s:", round(time.time()-t0,1))
        await b.close()

asyncio.run(main())
print("\n=== LOGS/ERROS ===")
falhou=[l for l in logs if "falhou" in l[1] or l[0]=="pageerror"]
print("TOTAL eventos:", len(logs), "| com 'falhou'/pageerror:", len(falhou))
for k,v in logs[-40:]:
    print(f"  [{k}] {v}")
