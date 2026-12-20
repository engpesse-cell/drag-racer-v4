#!/usr/bin/env python3
"""bancada_som.py — roda a bancada de som (cadeia real, sem 3D) e mede por carro.

Página: /_arrancada/_bancada_som.html (usa som.js + som-worklet.js + motor_worker.js que
estão no ar). Prova, em número: motor sai do engine_sim, o canto do pneu aparece na
patinagem, a torcida fica abaixo do motor e a árvore/verde soam.

Uso: python3 bancada/bancada_som.py [id,id,...]
"""
import json, sys, time
import numpy as np
from playwright.sync_api import sync_playwright

URL = 'https://bancada.listerfy.com.br/_arrancada/_bancada_som.html?nc=%d' % int(time.time())
SAIDA = '/root/arrancada/bancada/bancada_som.json'
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or ['kohler', 'shovel', 'civic', 'vr6']
engines = {e['id']: e for e in json.load(open('/root/arrancada/engines.json'))}
carros = [{'id': i, 'nome': engines[i]['nome'], 'mr': engines[i]['mr'],
           'node': engines[i]['node'], 'redline': engines[i]['redline']} for i in ids]

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required',
                                  '--disable-dev-shm-usage', '--no-sandbox'])
    pg = nav.new_page(viewport={'width': 800, 'height': 500})
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_function('window.__prontoBancada === true', timeout=60000)
    print('# bancada aberta; motores:', ', '.join(ids), flush=True)
    dados = pg.evaluate('(c) => window.__prova(c)', carros)
    nav.close()
    if erros:
        print('# erros de página:', erros[:3], file=sys.stderr)

json.dump(dados, open(SAIDA, 'w'), indent=1)

def g(r, k, f='rms'):
    v = (r.get(k) or {}).get(f)
    return v if isinstance(v, (int, float)) else 0

print('\n%-8s %-5s %6s %7s %7s %8s %8s %8s' % ('carro', 'cil', 'pela', 'lenta', 'alto', 'pneu', 'torcida', 'nível/eng'))
for r in dados:
    if 'erro' in r:
        print('%-8s ERRO %s' % (r['id'], r['erro'])); continue
    print('%-8s %-5s %6s %7.3f %7.3f %8.3f %8.3f %8.3f' % (
        r['id'], r['cil'], str(r.get('pela'))[:6], g(r, 'lenta'), g(r, 'alto'),
        g(r, 'patinando', 'canto'), g(r, 'verde', 'torcida'), g(r, 'alto', 'nivel')))

print('\n# bandas em giro alto e em lenta (dB médio): motor ≠ pneu ≠ torcida')
print('%-8s %8s %8s %8s %8s | %8s %8s | %8s' % ('carro', 'baixo', 'medio', 'pres', 'ar', 'lenta-bx', 'lenta-mid', 'pneu<2.6k'))
for r in dados:
    if 'erro' in r:
        continue
    a = r['alto']['bandas'] or {}
    l = r['lenta']['bandas'] or {}
    print('%-8s %8.1f %8.1f %8.1f %8.1f | %8.1f %8.1f | %8.1f' % (
        r['id'], a.get('baixo', -120), a.get('medio', -120), a.get('presenca', -120), a.get('ar', -120),
        l.get('baixo', -120), l.get('medio', -120), (r['patinando']['bandas'] or {}).get('presenca', -120)))

ok = [r for r in dados if 'erro' not in r and r['alto'].get('bandas')]
if len(ok) > 1:
    chaves = ('baixo', 'medio', 'presenca', 'ar')
    M = np.array([[r['alto']['bandas'][k] for k in chaves] for r in ok])
    ks = [r['id'] for r in ok]
    print('\n# distância entre carros na SAÍDA DA CADEIA (dB RMS, 4 faixas) — audível acima de ~3 dB')
    print('%-8s' % '' + ''.join('%8s' % k[:7] for k in ks))
    for i, a in enumerate(ks):
        print('%-8s' % a[:8] + ''.join('%8.1f' % (0.0 if i == j else float(np.sqrt(np.mean((M[i] - M[j]) ** 2))))
                                       for j in range(len(ks))))

# torcida tem de ficar abaixo do motor (o dono pediu "sem competir")
print('\n# torcida x motor (o dono pediu volume baixo, sem competir)')
for r in dados:
    if 'erro' in r:
        continue
    tv = g(r, 'alto', 'torcida'); 
    print('%-8s torcida=%s  (envelope do worklet, motor em giro alto)' % (r['id'], tv))
print('\n# json: ' + SAIDA)
