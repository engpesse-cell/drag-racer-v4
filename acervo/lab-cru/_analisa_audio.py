import wave, numpy as np, sys, json

def analisa(path, rpm=None):
    w = wave.open(path)
    sr = w.getframerate(); n = w.getnframes()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
    w.close()
    # ignora 0,2 s inicial e final (fade do recorder)
    x = x[int(0.25 * sr):len(x) - int(0.25 * sr)]
    if len(x) < sr // 4:
        return {"erro": "curto"}
    jan = np.hanning(len(x))
    X = np.abs(np.fft.rfft(x * jan))
    f = np.fft.rfftfreq(len(x), 1 / sr)
    p = X ** 2
    tot = p.sum() + 1e-20
    faixas = {"<80": (0, 80), "80-160": (80, 160), "160-400": (160, 400),
              "400-1k": (400, 1000), "1k-3k": (1000, 3000), "3k-8k": (3000, 8000), ">8k": (8000, sr / 2)}
    out = {}
    for k, (a, b) in faixas.items():
        out[k] = round(100 * p[(f >= a) & (f < b)].sum() / tot, 1)
    # pico espectral e centróide
    pico = float(f[np.argmax(X)])
    cent = float((f * p).sum() / tot)
    rms = float(np.sqrt((x ** 2).mean()))
    out["pico_Hz"] = round(pico, 1)
    out["centroide_Hz"] = round(cent, 0)
    out["rms_dB"] = round(20 * np.log10(rms + 1e-9), 1)
    if rpm:
        f0 = rpm / 60 * 4          # V8: 4 explosões por volta
        out["f0_esperado_Hz"] = round(f0, 1)
        # energia nos 5 primeiros harmônicos da ordem de fogo (o que dá "motor")
        harm = 0
        for k in range(1, 6):
            alvo = f0 * k
            m = (f > alvo * 0.94) & (f < alvo * 1.06)
            harm += p[m].sum()
        out["harm_fogo_%"] = round(100 * harm / tot, 1)
    return out

for arq, rpm in [("som_lenta_notebook.wav", 900), ("som_carga_notebook.wav", 1900), ("som_carga_fone.wav", 1900)]:
    try:
        print(arq, json.dumps(analisa("/root/lab-cru/" + arq, rpm), ensure_ascii=False))
    except Exception as e:
        print(arq, "ERRO", e)
