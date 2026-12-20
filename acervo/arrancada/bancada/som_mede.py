#!/usr/bin/env python3
"""som_mede.py — mede o som que o engine_sim entrega, motor por motor, no browser.

O critério do dono é "trocar de carro muda o som de forma audível". Isso se prova medindo
o sinal ANTES da mixagem: se Harley (V-twin 45°) e Kohler (2 cil. em linha) já diferem no
PCM do wasm, o som é combustão de verdade. Se não diferem, nenhum efeito salva.

Uso: python3 bancada/som_mede.py [id,id,...] [--wav]
"""
import base64, json, os, subprocess, sys, time, urllib.request

RAIZ = '/var/www/bancada'
SAIDA_WAV = '/root/arrancada/bancada/som_wav'
JSONL = '/root/arrancada/bancada/som_medido.jsonl'
PORTA = 8765

ids = [a for a in sys.argv[1:] if not a.startswith('--')]
quer_wav = '--wav' in sys.argv
engines_todos = json.load(open('/root/arrancada/engines.json'))
if not ids:
    ids = ['kohler', 'shovel', 'civic', 'vr6', 'ls', 'ferrari', 'f1']
engines = [e for e in engines_todos if e['id'] in ids]
faltando = set(ids) - {e['id'] for e in engines}
if faltando:
    sys.exit('motor desconhecido: ' + ', '.join(faltando))

# 1) servidor local na raiz do site (o engine_sim.data e os .mr vêm por HTTP)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1',
                        '--directory', RAIZ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(40):
    try:
        urllib.request.urlopen('http://127.0.0.1:%d/_som/mede.html' % PORTA, timeout=1)
        break
    except Exception:
        time.sleep(0.2)

try:
    from playwright.sync_api import sync_playwright
    dados = []
    with sync_playwright() as p:
        nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                      '--disable-gpu', '--disable-dev-shm-usage', '--no-sandbox'])
        pg = nav.new_page()
        erros = []
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.goto('http://127.0.0.1:%d/_som/mede.html' % PORTA, wait_until='load', timeout=60000)
        pg.wait_for_function('window.__pronto === true', timeout=60000)
        # um motor por vez, gravando cada resultado em disco: se a máquina matar o processo
        # no meio (esta VM é compartilhada e já ficou sem swap), o que passou não se perde.
        for e in engines:
            t0 = time.time()
            r = pg.evaluate('''(engs) => window.__mede(engs, 48)''',
                            [{'id': e['id'], 'nome': e['nome'], 'mr': e['mr'],
                              'node': e['node'], 'redline': e['redline']}])
            dados.extend(r)
            with open(JSONL, 'a') as fh:
                for item in r:
                    fh.write(json.dumps(item) + '\n')
            print('# %s em %.1fs' % (e['id'], time.time() - t0), flush=True)
        nav.close()
    if erros:
        print('# console:', erros[:3], file=sys.stderr)
finally:
    srv.terminate()

import numpy as np


def analisa(pcm, sr, rpm, cil):
    """Devolve a assinatura espectral do motor naquele ponto de giro."""
    pcm = pcm.astype(np.float64)
    freqs = np.fft.rfftfreq(16384, 1 / sr)
    # média de Welch (Hann, 16384 pontos)
    jan = np.hanning(16384)
    acc = np.zeros(len(freqs))
    n = 0
    for s in range(0, len(pcm) - 16384, 8192):
        acc += np.abs(np.fft.rfft(pcm[s:s + 16384] * jan))
        n += 1
    mag = acc / max(1, n)
    energia = mag ** 2
    total = energia.sum()
    tiro = (rpm / 60) * (cil / 2)          # ciclos de combustão por segundo (4 tempos)
    pico_hz = float(freqs[np.argmax(mag[1:]) + 1])
    # picos dominantes
    idx = np.where((mag[1:-1] > mag[:-2]) & (mag[1:-1] >= mag[2:]))[0] + 1
    top = idx[np.argsort(mag[idx])[-6:]][::-1]
    # bandas de 1/3 de oitava: assinatura comparável entre motores
    centros = 31.5 * 2 ** (np.arange(0, 30) / 3.0)
    faixas = []
    for c in centros:
        lo, hi = c / 2 ** (1 / 6), c * 2 ** (1 / 6)
        m = (freqs >= lo) & (freqs < hi)
        faixas.append(float(energia[m].sum() / max(1e-30, total)))
    faixas = np.array(faixas)
    assin = 10 * np.log10(faixas + 1e-9)
    return {
        'rpm': int(round(rpm)), 'tiroHz': round(tiro, 1),
        'picoHz': round(pico_hz, 1),
        'picos': [round(float(freqs[i]), 1) for i in top],
        'centroideHz': round(float((freqs * mag).sum() / max(1e-12, mag.sum())), 1),
        'bandas': {f'{lo}-{hi}Hz': round(100 * float(energia[(freqs >= lo) & (freqs < hi)].sum() / max(1e-30, total)), 1)
                   for lo, hi in [(0, 100), (100, 300), (300, 800), (800, 2000), (2000, 6000), (6000, 20000)]},
        'assinaturaDB': assin,
    }


def wav(nome, pcm, sr):
    os.makedirs(SAIDA_WAV, exist_ok=True)
    import wave
    with wave.open(os.path.join(SAIDA_WAV, nome + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(pcm, -1, 1) * 32767).astype('<i2').tobytes())


relatorio, assinaturas = [], {}
for eng in dados:
    if 'erro' in eng:
        relatorio.append(eng)
        continue
    reg = {'id': eng['id'], 'nome': eng['nome'], 'cil': eng['cil'], 'redline': eng['redline'], 'pontos': []}
    for pt in eng['pontos']:
        pcm = np.frombuffer(base64.b64decode(pt['pcm16']), dtype='<i2').astype(np.float32) / 32767.0
        a = analisa(pcm, pt['sr'], pt['rpm'], eng['cil'])
        a['picoAmp'] = pt['pico']; a['rms'] = pt['rms']
        reg['pontos'].append(a)
        if quer_wav:
            wav('%s_%d' % (eng['id'], pt['alvoRpm']), pcm, pt['sr'])
        if pt['alvoRpm'] == max(x['alvoRpm'] for x in eng['pontos']):
            assinaturas[eng['id']] = a['assinaturaDB']
    relatorio.append(reg)

# tabela legível
print('%-10s %-22s %4s %6s %8s %8s %8s %8s' % ('id', 'motor', 'cil', 'rpm', 'tiroHz', 'picoHz', 'centrHz', 'picoAmp'))
for r in relatorio:
    if 'erro' in r:
        print('%-10s ERRO: %s' % (r['id'], r['erro'])); continue
    for p in r['pontos']:
        print('%-10s %-22s %4d %6d %8.1f %8.1f %8.1f %8.4f' % (
            r['id'], r['nome'][:22], r['cil'], p['rpm'], p['tiroHz'], p['picoHz'], p['centroideHz'], p['picoAmp']))

# distância entre assinaturas (quanto maior, mais audivelmente diferente)
if len(assinaturas) > 1:
    ks = list(assinaturas)
    print('\n# distância entre assinaturas (dB RMS, 1/3 oitava, 31 Hz–10 kHz) — piso de audibilidade ~3 dB')
    print('%-10s' % '' + ''.join('%9s' % k[:8] for k in ks))
    for a in ks:
        lin = '%-10s' % a[:10]
        for b in ks:
            d = float(np.sqrt(np.mean((assinaturas[a] - assinaturas[b]) ** 2))) if a != b else 0.0
            lin += '%9.1f' % d
        print(lin)

def limpa(r):
    if 'erro' in r:
        return r
    out = dict(r)
    out['pontos'] = [{k: (v.tolist() if isinstance(v, np.ndarray) else v) for k, v in p.items()}
                     for p in r['pontos']]
    return out


json.dump([limpa(r) for r in relatorio], open('/root/arrancada/bancada/som_medido.json', 'w'), indent=1)
print('\n# bruto em /root/arrancada/bancada/som_medido.json', ' · wavs em ' + SAIDA_WAV if quer_wav else '')
