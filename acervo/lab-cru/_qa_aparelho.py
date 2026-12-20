import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await b.new_page(viewport={"width":900,"height":900})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:180]))
        pg.on("console", lambda m: errs.append("console:"+m.text[:140]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(6000)
        # 1) painel montou?
        print("painel som:", await pg.evaluate("()=>{const p=document.getElementById('som-painel'); return {filhos:p?p.childElementCount:0, temAuto:!!document.getElementById('sp-auto'), temEsp:!!document.getElementById('sp-esp')}}"))
        # 2) sonda do aparelho (deve rodar o teste de estéreo real)
        d=await pg.evaluate("()=>MotorLab.sondaAparelho()")
        print("APARELHO:", json.dumps(d, ensure_ascii=False))
        # 3) AUTO completo
        a=await pg.evaluate("()=>SomLab.auto()")
        print("AUTO:", json.dumps(a, ensure_ascii=False)[:600])
        print("aparelho no painel:", await pg.evaluate("()=>document.getElementById('sp-aparelho').textContent"))
        # 4) espacial ligado de verdade no worklet?
        await pg.evaluate("()=>MotorLab.espacial(true, 90, 1)")
        await pg.wait_for_timeout(1200)
        print("estado som:", json.dumps(await pg.evaluate("()=>{const e=MotorLab.estado(); return {falhou:e.falhou,bloco:e.blocoMotor,queued:e.queued}}"), ensure_ascii=False))
        await pg.screenshot(path="/root/lab-cru/_print_som_painel.png", full_page=True)
        print("ERROS:", errs[:6])
        await b.close()
asyncio.run(main())
