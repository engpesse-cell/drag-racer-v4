import asyncio, base64, json, os, sys, wave
import numpy as np
from playwright.async_api import async_playwright

# GRADE: cada célula = (throttle, carga de freio). O giro é o que o motor DER — é ele que vai no
# índice, e o player interpola no giro MEDIDO. Nada de forçar giro: forçar matava a combustão.
THRS = [0.04, 0.15, 0.30, 0.50, 0.70, 1.00]
FREIOS = [6, 12, 22, 38, 62, 95, 140, 200, 285, 400, 560, 780, 1050]
SEG = 1.6
DIN = int(os.environ.get('DIN', '4500'))
CARRO = os.environ.get('CARRO', 'ferrari')
SAIDA = '/root/lab-cru/bake/cellas2'
os.makedirs(SAIDA, exist_ok=True)


def grava(cam, x, taxa):
    with wave.open(cam, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(taxa)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        info = await pg.evaluate("(c) => Bake.sobe(c)", CARRO)
        print("motor:", info, flush=True)
        indice = []
        n = 0
        t0 = asyncio.get_event_loop().time()
        for thr in THRS:
            for fr in FREIOS:
                nome = "%s_t%03d_f%04d.wav" % (CARRO, int(thr * 100), fr)
                cam = os.path.join(SAIDA, nome)
                d = await pg.evaluate("(o) => Bake.cella(o)",
                                      {"rpm": 0, "thr": thr, "seg": SEG, "din": DIN, "aquece": 1.2, "freio": fr})
                x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32) / 32768.0
                grava(cam, x, d['taxa'])
                n += 1
                rpm = d['rpmMedio']
                estado = "MORTO" if rpm < 200 else ("QUEIMANDO" if d['afr'] > 8 else "SEM QUEIMA")
                rms = float(np.sqrt((x ** 2).mean()))
                indice.append({"arquivo": nome, "thr": thr, "freio": fr, "rpm": rpm,
                               "afr": d['afr'], "ar": d['ar'], "rms": round(rms, 4),
                               "n": int(d['amostras']), "taxa": d['taxa'], "estado": estado})
                print("t %.2f freio %5d -> rpm %6.1f | afr %5.2f ar %7.1f | rms %.3f | %s"
                      % (thr, fr, rpm, d['afr'], d['ar'], rms, estado), flush=True)
        json.dump({"carro": CARRO, "dinamica": DIN, "seg": SEG, "cellas": indice},
                  open('/root/lab-cru/bake/indice2.json', 'w'), indent=1)
        print("ERROS:", errs)
        print("%d células em %.0f s" % (n, asyncio.get_event_loop().time() - t0))
        await b.close()

asyncio.run(main())
