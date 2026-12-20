import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":678,"height":322})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        pg.on("console", lambda m: errs.append("console:"+m.text[:120]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(339,160); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(8000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("SOM:", json.dumps({k:e[k] for k in ('falhou','queued','latenciaMs','underruns','blocoMotor','durBlocoMs','emendas')}))
        r=await pg.evaluate("()=>{const t=document.getElementById('r_fila'); return t?t.textContent:'AUSENTE'}")
        print("painel fila·latência·fomes:", r)
        m=await pg.evaluate("()=>window.LabInercia ? (LabInercia.medidas ? JSON.stringify(LabInercia.medidas) : 'sem medidas expostas') : 'sem LabInercia'")
        print("medidas:", m[:200])
        await pg.screenshot(path="/root/lab-cru/_print_audio_678x322.png")
        print("ERROS:", errs[:6])
        await b.close()
asyncio.run(main())
