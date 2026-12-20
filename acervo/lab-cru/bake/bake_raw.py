import asyncio, base64, json, os, sys
import numpy as np
from playwright.async_api import async_playwright

# CAPTURA AS PUXADAS CRUAS e salva em disco. Fatiar é etapa separada (fatiar.py), para poder
# refazer o corte (janela, tolerância de deriva) SEM rodar o engine_sim de novo.
CARRO = os.environ.get('CARRO', 'ferrari')
THRS = [float(x) for x in os.environ.get('THRS', '0.04,0.15,0.30,0.50,0.70,1.00').split(',')]
SEG = float(os.environ.get('SEG_PUXADA', '20'))
DIN = int(os.environ.get('DIN', '4500'))
SAIDA = '/root/lab-cru/bake/raw'
os.makedirs(SAIDA, exist_ok=True)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("https://bancada.listerfy.com.br/_lab-inercia/bake.html", wait_until="load")
        print("motor:", await pg.evaluate("(c) => Bake.sobe(c)", CARRO), flush=True)
        for thr in THRS:
            d = await pg.evaluate("(o) => Bake.puxada(o)",
                                  {"thr": thr, "seg": SEG, "inercia": 2000, "freio": 0, "sobe": 0,
                                   "din": DIN, "zera": True})
            raw = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2')
            nome = 'puxada_t%03d' % int(thr * 100)
            raw.tofile(os.path.join(SAIDA, nome + '.raw'))
            json.dump({'thr': thr, 'taxa': d['taxa'], 'bloco': d['bloco'], 'rpms': d['rpms'],
                       'afr': d['afr'], 'ar': d['ar'], 'seg': SEG, 'din': DIN},
                      open(os.path.join(SAIDA, nome + '.json'), 'w'))
            rp = np.array(d['rpms'])
            print("thr %.2f: giro %.0f -> %.0f | afr %.2f ar %.1f | %d blocos | salvo %s"
                  % (thr, rp[0], rp[-1], d['afr'], d['ar'], len(rp), nome), flush=True)
        print("ERROS:", errs)
        await b.close()

asyncio.run(main())
