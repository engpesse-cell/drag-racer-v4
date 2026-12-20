import asyncio, base64, json, os, wave
import numpy as np
from playwright.async_api import async_playwright

# PUXADA + FATIAMENTO POR GIRO
# Para cada carga (throttle) o motor é levado perto do corte e depois varre o giro; o Python corta
# janelas de 1,0 s centradas em cada giro alvo. A célula guarda o giro REAL medido na janela.
CARRO = os.environ.get('CARRO', 'ferrari')
THRS = [float(x) for x in os.environ.get('THRS', '0.04,0.15,0.30,0.50,0.70,1.00').split(',')]
ALVOS = list(range(900, 9001, 300))          # 28 alvos
SEG_PUXADA = float(os.environ.get('SEG_PUXADA', '20'))
INERCIA = float(os.environ.get('INERCIA', '2000'))   # tambor pesado: a subida fica lenta
SOBE = float(os.environ.get('SOBE', '0'))            # 0 = grava a subida desde a lenta
ZERA = os.environ.get('ZERA', '1') != '0'            # cai para a lenta antes de cada coluna
JANELA = 1.0                                 # segundos por célula
DIN = int(os.environ.get('DIN', '4500'))
SAIDA = '/root/lab-cru/bake/cellas3'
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
        print("motor:", await pg.evaluate("(c) => Bake.sobe(c)", CARRO), flush=True)
        indice = []
        for thr in THRS:
            d = await pg.evaluate("(o) => Bake.puxada(o)",
                                  {"thr": thr, "seg": SEG_PUXADA, "inercia": INERCIA, "freio": 0,
                                   "sobe": SOBE, "din": DIN, "zera": ZERA})
            x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32) / 32768.0
            rpms = np.array(d['rpms'], dtype=np.float32)          # giro por bloco
            bloco = d['bloco']; taxa = d['taxa']
            porSeg = taxa / bloco
            print("puxada thr %.2f: %d blocos | giro %.0f -> %.0f | afr %.2f ar %.1f"
                  % (thr, len(rpms), rpms[0], rpms[-1], d['afr'], d['ar']), flush=True)
            nJan = int(JANELA * porSeg)                            # blocos por janela
            for alvo in ALVOS:
                idx = np.where(np.abs(rpms - alvo) < max(60, alvo * 0.02))[0]
                if len(idx) == 0:
                    continue
                i0 = int(idx[0])
                if i0 + nJan > len(rpms):
                    i0 = len(rpms) - nJan
                if i0 < 0:
                    continue
                seg = x[i0 * bloco:(i0 + nJan) * bloco]
                rpmReal = float(rpms[i0:i0 + nJan].mean())
                deriva = float(rpms[i0:i0 + nJan].max() - rpms[i0:i0 + nJan].min())
                nome = "%s_t%03d_r%05d.wav" % (CARRO, int(thr * 100), int(rpmReal))
                grava(os.path.join(SAIDA, nome), seg, taxa)
                indice.append({"arquivo": nome, "thr": thr, "rpm": round(rpmReal, 1),
                               "deriva": round(deriva, 1), "alvo": alvo,
                               "rms": round(float(np.sqrt((seg ** 2).mean())), 4),
                               "n": int(len(seg)), "taxa": taxa})
            print("   -> %d células até agora" % len(indice), flush=True)
        json.dump({"carro": CARRO, "dinamica": DIN, "janela": JANELA, "cellas": indice},
                  open('/root/lab-cru/bake/indice3.json', 'w'), indent=1)
        print("ERROS:", errs)
        await b.close()

asyncio.run(main())
