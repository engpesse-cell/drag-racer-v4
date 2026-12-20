import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        nav=await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg=await nav.new_page(viewport={"width":900,"height":700})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        pg.on("console", lambda m: errs.append("console:"+m.text[:120]) if m.type=="error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']: break
            await pg.wait_for_timeout(500)
        await pg.mouse.click(450,300); await pg.keyboard.press("KeyM"); await pg.wait_for_timeout(8000)
        e=await pg.evaluate("()=>MotorLab.estado()")
        print("estado:", json.dumps({k:e[k] for k in ('falhou','queued','latenciaMs','underruns','blocoMotor','simFreq','dinamicaAutomatica')}, ensure_ascii=False))
        s=await pg.evaluate("()=>MotorLab.servo(900,9000)")
        print("servo 900->9000:", json.dumps({k:s[k] for k in ('ms63','ms90','inicial')}, ensure_ascii=False), "| traj[:6]", s['traj'][:6])
        await pg.wait_for_timeout(3000)
        e2=await pg.evaluate("()=>MotorLab.sondaMotor()")
        print("probe:", json.dumps({k:e2.get(k) for k in ('alvoFila','fomes','dinamicaAtual','degrauDin','bloco','taxaAudio')}, ensure_ascii=False))
        print("selo tela:", await pg.evaluate("()=>document.getElementById('som-saude').textContent"))
        print("ERROS:", errs[:5])
        await nav.close()
asyncio.run(main())
