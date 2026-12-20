import wave, numpy as np, json

def ordens(path, rpm):
    w = wave.open(path); sr = w.getframerate(); n = w.getnframes()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
    w.close()
    x = x[int(0.3 * sr):len(x) - int(0.3 * sr)]
    X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    f = np.fft.rfftfreq(len(x), 1 / sr)
    p = X ** 2; tot = p.sum() + 1e-20
    f0 = rpm / 60.0 * 4           # ordem 4 = fogo (V8 4 tempos)
    # picos locais acima de 40 Hz
    picos = []
    for i in range(2, len(X) - 2):
        if f[i] < 40: continue
        if X[i] > X[i-1] and X[i] > X[i+1] and X[i] > X.max() * 0.02:
            picos.append((X[i], f[i]))
    picos.sort(reverse=True)
    top = []
    for amp, fr in picos[:8]:
        top.append({"Hz": round(fr, 1), "ordem": round(fr / (f0 / 4), 2), "%": round(100 * p[int(round(fr / (sr / len(x))))] / tot, 1)})
    # energia por ordem até 24
    ordens_e = {}
    for k in range(1, 25):
        alvo = (f0 / 4) * k
        m = (f > alvo * 0.96) & (f < alvo * 1.04)
        e = 100 * p[m].sum() / tot
        if e > 0.5: ordens_e[k] = round(e, 1)
    return {"rpm": rpm, "f0_ordem4_Hz": round(f0, 1), "picos": top,
            "energia_por_ordem_%": ordens_e,
            "centroide_Hz": round(float((f * p).sum() / tot), 0),
            "bandas": {b: round(100 * p[(f >= a) & (f < c)].sum() / tot, 1)
                       for b, a, c in [("<80", 0, 80), ("80-160", 80, 160), ("160-400", 160, 400),
                                       ("400-1k", 400, 1000), ("1k-3k", 1000, 3000),
                                       ("3k-8k", 3000, 8000), (">8k", 8000, sr / 2)]}}

for r, sim in [(900, 900), (3000, 2214), (6000, 5572)]:
    print(json.dumps(ordens("/root/lab-cru/ordem_%d.wav" % r, sim), ensure_ascii=False))
