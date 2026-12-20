import asyncio, json, numpy as np
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/?qa=pcm", wait_until="load")
        await pg.wait_for_timeout(4000)
        await pg.keyboard.press("KeyM")
        await pg.wait_for_timeout(11000)
        for rpm in (900, 3000, 6000):
            await pg.evaluate("""(rpm) => {
                const L = LabInercia; L.reset(); L.neutro();
                clearInterval(window.__fixo);
                window.__fixo = setInterval(() => { LabInercia.S.wMot = rpm * 2 * Math.PI / 60; }, 6);
            }""", rpm)
            await pg.wait_for_timeout(1800)
            r = await pg.evaluate("() => MotorLab.pcmCru(10)")
            dados = r.get("dados") or []
            if len(dados) < 4096:
                print(rpm, "PCM vazio", str(r)[:200]); continue
            x = np.array(dados, dtype=float)
            X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
            f = np.fft.rfftfreq(len(x))          # normalizado: 0..0.5
            p = X ** 2
            # top picos em frequência normalizada -> Hz se a taxa for 44100
            idx = np.argsort(p)[::-1][:6]
            tops = sorted([(round(float(f[i]), 5), i) for i in idx if 0 < f[i] < 0.5])
            hz44 = [round(t[0] * 44100, 1) for t in tops]
            hz48 = [round(t[0] * 48000, 1) for t in tops]
            rms = float(np.sqrt((x ** 2).mean()))
            print("rpm alvo", rpm, "| sim", r.get("rpm"), "| freq sim", r.get("freq"),
                  "| rms %.4f" % rms)
            print("   picos norm:", [round(t[0], 4) for t in tops[:4]],
                  "| se 44,1k:", hz44[:4], "| se 48k:", hz48[:4],
                  "| fogo esperado Hz:", round((r.get('rpm') or rpm) / 60 * 4, 1))
        await pg.evaluate("() => clearInterval(window.__fixo)")
        print("ERROS", errs[:4])
        await b.close()

asyncio.run(main())
