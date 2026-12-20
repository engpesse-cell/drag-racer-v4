import asyncio, base64, json, os, wave
import numpy as np
from playwright.async_api import async_playwright

# BANCO DEFINITIVO: célula em REGIME (giro preso por freio de dinamômetro, motor queimando).
# Como o giro é preso: primeiro MEDE a curva freio -> giro nesta carga (mapa), depois INVERTE por
# interpolação e aplica. Controlador em laço foi descartado (oscilava: erro de −46% a +43%).
CARRO = os.environ.get('CARRO', 'ferrari')
THRS = [float(x) for x in os.environ.get('THRS', '0.04,0.15,0.30,0.50,0.70,1.00').split(',')]
FREIOS = [0, 20, 40, 60, 80, 110, 150, 200, 260, 330, 410, 500, 610, 740, 900]
PASSO = int(os.environ.get('PASSO', '300'))
ALVOS = list(range(900, 9001, PASSO))
SEG = float(os.environ.get('SEG', '1.2'))
DIN = int(os.environ.get('DIN', '4500'))
SAIDA = '/root/lab-cru/bake/cellas5'
os.makedirs(SAIDA, exist_ok=True)


def brake_para(mapa, alvo):
    """inverte a curva freio->giro: devolve o freio que deve segurar `alvo` rpm."""
    pts = [(p['freio'], p['rpm']) for p in mapa if p['rpm'] > 350]
    if not pts:
        return None
    pts.sort(key=lambda t: t[1], reverse=True)      # giro decrescente
    prev = None
    mono = []
    for f, r in pts:                                 # mantém só o trecho monotônico
        if prev is None or r < prev:
            mono.append((f, r)); prev = r
    if not mono:
        return None
    if alvo >= mono[0][1]:
        return float(mono[0][0])
    if alvo <= mono[-1][1]:
        return float(mono[-1][0])
    for i in range(len(mono) - 1):
        f0, r0 = mono[i]; f1, r1 = mono[i + 1]
        if r0 >= alvo >= r1:
            t = (r0 - alvo) / max(1e-9, r0 - r1)
            return f0 + t * (f1 - f0)
    return float(mono[-1][0])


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
            mp = await pg.evaluate("(o) => Bake.mapa(o)", {"thr": thr, "freios": FREIOS})
            print("mapa thr %.2f: %s" % (thr, " ".join("%d:%.0f" % (q['freio'], q['rpm']) for q in mp['pontos'])), flush=True)
            feitas = 0
            # FAIXA ALCANÇÁVEL desta carga: um motor livre não segura giro baixo em plena carga
            # (o freio que precisaria é o mesmo que apaga o motor). Medido: a 100% de carga o
            # menor giro estável é ~5.200 rpm; a 4% o maior é ~1.300 rpm. Fora daí nem chamo o
            # engine_sim — antes eu chamava e a célula era descartada depois de ~2 min de arranque.
            vivos = [q['rpm'] for q in mp['pontos'] if q['rpm'] > 350]
            if not vivos:
                print("   thr %.2f -> carga sem faixa estável" % thr, flush=True); continue
            # PISO CONSERVADOR: um único ponto fora da tendência (medido: 528 rpm a 610 N·m na
            # carga 70%) abria a faixa até 465 rpm e o script tentava 900-5.000 rpm, onde o freio
            # necessário APAGA o motor — cada tentativa custa ~2 min de arranque. Uso 33% do teto.
            rmax = max(vivos) * 1.03
            rmin = max(500.0, rmax * 0.33)
            print("   faixa estável: %.0f a %.0f rpm" % (rmin, rmax), flush=True)
            for alvo in ALVOS:
                if alvo < rmin or alvo > rmax:
                    continue
                fr = brake_para(mp['pontos'], alvo)
                if fr is None:
                    continue
                d = await pg.evaluate("(o) => Bake.fixa(o)",
                                      {"rpm": alvo, "thr": thr, "seg": SEG, "din": DIN, "freio0": fr})
                rpm = d['rpmMedio']
                if rpm < 400 or abs(rpm / alvo - 1) > 0.08:      # não segurou: descarta
                    continue
                x = np.frombuffer(base64.b64decode(d['i16']), dtype='<i2').astype(np.float32) / 32768.0
                nome = '%s_t%03d_r%05d.wav' % (CARRO, int(thr * 100), int(rpm))
                with wave.open(os.path.join(SAIDA, nome), 'wb') as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(d['taxa'])
                    w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
                X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
                f = np.fft.rfftfreq(len(x), 1 / d['taxa']); tot = (X ** 2).sum() + 1e-12
                o4 = rpm / 60 * 4
                e4 = float((X[(f >= o4 * 0.94) & (f < o4 * 1.06)] ** 2).sum() / tot * 100)
                alto = float((X[(f >= 1000) & (f < 6000)] ** 2).sum() / tot * 100)
                indice.append({"arquivo": nome, "thr": thr, "rpm": round(rpm, 1), "freio": d['freio'],
                               "afr": d['afr'], "ar": d['ar'], "rms": d['rms'],
                               "ordem4": round(e4, 2), "alto": round(alto, 2),
                               "n": int(d['amostras']), "taxa": d['taxa']})
                feitas += 1
            print("   thr %.2f -> %d células (de %d alvos)" % (thr, feitas, len(ALVOS)), flush=True)
        json.dump({"carro": CARRO, "dinamica": DIN, "seg": SEG, "cellas": indice},
                  open('/root/lab-cru/bake/indice5.json', 'w'), indent=1)
        print("ERROS:", errs)
        print("TOTAL %d células" % len(indice))
        await b.close()

asyncio.run(main())
