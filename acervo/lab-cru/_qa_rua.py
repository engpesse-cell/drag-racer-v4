import asyncio
import numpy as np
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await nav.new_page(viewport={"width": 900, "height": 700})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:170]))
        pg.on("console", lambda m: errs.append("console:" + m.text[:130]) if m.type == "error" else None)
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/", wait_until="load")
        for _ in range(40):
            if (await pg.evaluate("()=>MotorLab.estado()"))['pronto']:
                break
            await pg.wait_for_timeout(500)

        d = await pg.evaluate("()=>{const e=MotorLab.estado(); return {rpm:e.rpmSim, nome:e.nome, diag:e.diag&&e.diag.rpmNaPartida}}")
        print("PARTIDA no boot: rpm %s (na partida %s)" % (d['rpm'], d['diag']))

        print("== MARCHA LENTA NO AMBIENTE RUA (motor solto, 8 s) ==")
        await pg.mouse.click(450, 300)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(6000)
        rpms = await pg.evaluate("""async ()=>{
            const out=[]; const t0=performance.now();
            while(performance.now()-t0 < 8000){
                out.push(MotorLab.estado().rpmSim);
                await new Promise(r=>setTimeout(r,100));
            }
            return out;}""")
        a = np.array(rpms, float)
        a = a[a > 0]
        print("  %d amostras | media %.0f rpm | min %.0f max %.0f | desvio %.1f rpm (%.2f%%)" % (
            len(a), a.mean(), a.min(), a.max(), a.std(), 100 * a.std() / a.mean()))

        print("== ACELERANDO (pedal) ==")
        await pg.keyboard.down("Space")
        b = await pg.evaluate("""async ()=>{
            const out=[]; const t0=performance.now();
            while(performance.now()-t0 < 2500){
                out.push(MotorLab.estado().rpmSim);
                await new Promise(r=>setTimeout(r,100));
            }
            return out;}""")
        await pg.keyboard.up("Space")
        print("  rpm: %s" % [int(v) for v in b[:16]])

        e = await pg.evaluate("()=>MotorLab.estado()")
        print("selo:", await pg.evaluate("()=>document.getElementById('som-saude').textContent"))
        print("ambiente:", await pg.evaluate("()=>MotorLab.ambiente ? 'exposto' : 'sem api'"), "| falhou:", e.get('falhou'))
        print("ERROS:", errs[:4])
        await nav.close()

asyncio.run(main())
