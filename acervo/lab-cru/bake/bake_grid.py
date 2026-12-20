import asyncio, base64, json, os, sys
import numpy as np
from playwright.async_api import async_playwright

SAIDA = '/root/lab-cru/bake/cellas'
os.makedirs(SAIDA, exist_ok=True)

# grade: giro × carga. O jogo interpola entre células vizinhas (playbackRate + crossfade).
RPMS = list(range(900, 9001, 300))          # 28 pontos
THRS = [0.04, 0.25, 0.5, 0.75, 1.0]         # 5 pontos (0,04 = pé fora com combustão de lenta)
SEG = 1.6                                    # segundos de loop por célula
DIN = int(os.environ.get('DIN', '4500'))     # taxa da dinâmica na pré-renderização
CARRO = os.environ.get('CARRO', 'ferrari')
LIMITE = int(os.environ.get('LIMITE', '0'))  # 0 = tudo
AQUECE = 1.2

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        info = await pg.evaluate("(c) => Bake.sobe(c)", CARRO)
        print("motor:", info, flush=True)
        feitas = 0
        indice = []
        t0 = asyncio.get_event_loop().time()
        for rpm in RPMS:
            for thr in THRS:
                nome = "%s_%05d_%03d.wav" % (CARRO, rpm, int(thr * 100))
                cam = os.path.join(SAIDA, nome)
                if os.path.exists(cam):
                    feitas += 1
                    continue
                d = await pg.evaluate("(o) => Bake.cella(o)",
                                      {"rpm": rpm, "thr": thr, "seg": SEG, "din": DIN, "aquece": AQUECE})
                pcm = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32) / 32768.0
                # WAV mono 16-bit
                import wave
                with wave.open(cam, 'wb') as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(int(d['taxa']))
                    w.writeframes((np.clip(pcm, -1, 1) * 32767).astype('<i2').tobytes())
                # CONFERÊNCIA: todo pico tem que cair numa ORDEM inteira do motor (f / (rpm/60)).
                # V8 dispara em ordem 4, mas o pico dominante pode ser 8 ou 12 (harmônicos) —
                # medido: 900 rpm → 120 Hz = ordem 8; 5.572 rpm → 372 Hz = ordem 4.
                X = np.abs(np.fft.rfft(pcm * np.hanning(len(pcm))))
                f = np.fft.rfftfreq(len(pcm), 1.0 / d['taxa'])
                banda = (f > 20) & (f < 8000)
                picoHz = float(f[banda][np.argmax(X[banda])])
                ordem = picoHz / (d['rpmMedio'] / 60.0)
                feitas += 1
                print("%-30s rpm %5d→%6.1f thr %.2f | pico %5.0f Hz = ordem %5.1f | rms %.3f | %4d ms"
                      % (nome, rpm, d['rpmMedio'], thr, picoHz, ordem, d['rms'], d['ms']), flush=True)
                indice.append({"arquivo": nome, "rpm": rpm, "thr": thr, "amostras": d['amostras'],
                               "taxa": d['taxa'], "rms": d['rms'], "pico": d['pico'],
                               "picoHz": round(picoHz, 1), "ordem": round(ordem, 2)})
                if LIMITE and feitas >= LIMITE:
                    print("limite atingido"); await b.close(); return
        with open('/root/lab-cru/bake/indice.json', 'w') as fh:
            json.dump({"carro": CARRO, "dinamica": DIN, "seg": SEG, "rpms": RPMS, "thrs": THRS,
                       "cellas": indice}, fh, indent=1)
        print("ERROS:", errs)
        print("células:", feitas, "em %.1f s" % (asyncio.get_event_loop().time() - t0))
        await b.close()

asyncio.run(main())
