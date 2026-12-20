import json
from datetime import datetime, timezone, timedelta
BR = timezone(timedelta(hours=-3))
rows = []
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    l = l.strip()
    if not l:
        continue
    try:
        rows.append(json.loads(l))
    except Exception:
        pass

def ts(s):
    return datetime.fromisoformat(s)

owner = [r for r in rows if 'Macintosh' in (r.get('_ua') or '')]
now = ts(rows[-1]['_servidor_quando'])
print('AGORA srv:', now.strftime('%H:%M:%S'), 'UTC | BR:', now.astimezone(BR).strftime('%H:%M:%S'))

# estado de cada sessao
import collections
sess = collections.OrderedDict()
for r in owner:
    sess.setdefault(r.get('sessao'), []).append(r)
for s, rs in sess.items():
    if s == 'sem-id':
        continue
    beats = [r for r in rs if r.get('tipo') == 'batida']
    if not beats:
        continue
    print('%s  ultima batida BR=%s  ms=%s  houve_silencio=%.0fs' % (
        s, ts(beats[-1]['_servidor_quando']).astimezone(BR).strftime('%H:%M:%S'),
        beats[-1].get('ms_desde_abertura'), (now - ts(beats[-1]['_servidor_quando'])).total_seconds()))

# buracos da sessao longa com hora de parede
s = 'smwk1ho0afrzlx'
rs = [r for r in sess[s] if r.get('tipo') == 'batida'] if s in sess else []
t0 = ts(sess[s][0]['ambiente']['quando']) if s in sess else None
print('\nburacos smwk1ho0afrzlx (BR):')
for i in range(1, len(rs)):
    a, b = rs[i - 1], rs[i]
    d = (ts(b['_servidor_quando']) - ts(a['_servidor_quando'])).total_seconds()
    if d > 4:
        t_a = t0 + timedelta(milliseconds=a['ms_desde_abertura'])
        t_b = t0 + timedelta(milliseconds=b['ms_desde_abertura'])
        print('  %.1fs | br %s -> %s | ms %s -> %s' % (
            d, t_a.astimezone(BR).strftime('%H:%M:%S'), t_b.astimezone(BR).strftime('%H:%M:%S'),
            a['ms_desde_abertura'], b['ms_desde_abertura']))

# marcos de eventos da sessao longa
print('\nmarcos de evento smwk1ho0afrzlx (BR, hora de parede calculada):')
if s in sess:
    for r in sess[s]:
        if r.get('tipo') != 'batida':
            continue
        for x in (r.get('linhas') or []):
            if any(k in x for k in ['[log] gerado', '[tela] abre(dino)', '[tela] abre(garagem)', 'VER EM 3D']):
                pass
    # dedup: pegar ultima ocorrencia de cada
    vistos = {}
    for r in sess[s]:
        if r.get('tipo') != 'batida':
            continue
        for x in (r.get('linhas') or []):
            if '[log] gerado' in x or 'abre(dino)' in x or 'abre(garagem)' in x:
                vistos[x[:40]] = (r['ms_desde_abertura'], x[:80])
    for k, (ms, x) in vistos.items():
        t = (t0 + timedelta(milliseconds=ms)).astimezone(BR).strftime('%H:%M:%S')
        print('  ', t, 'ms=%s' % ms, x)
