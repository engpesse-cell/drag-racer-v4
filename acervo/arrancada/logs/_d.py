import json
from datetime import datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))


def T(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))


def brt(d):
    return d.astimezone(BRT).strftime('%H:%M:%S.%f')[:-3]


rows = []
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    l = l.strip()
    if not l:
        continue
    d = json.loads(l)
    if 'Macintosh' in d.get('_ua', '') or 'iPhone' in d.get('_ua', ''):
        d['_t'] = T(d['_servidor_quando'])
        rows.append(d)
rows.sort(key=lambda d: d['_t'])

print('ultimo registro Mac/iPhone no arquivo (BRT):', brt(rows[-1]['_t']))
print('agora (BRT):', datetime.now(BRT).strftime('%H:%M:%S'))
print()
for sess in ('smwk4srkr45mye', 'smwk6bp5grps64'):
    v = [d for d in rows if d['sessao'] == sess]
    ab = [d for d in v if d['tipo'] == 'abertura-principal'][0]
    beats = sorted([d for d in v if d['tipo'] == 'batida'], key=lambda d: d['_t'])
    inicio = T(ab['ambiente']['quando'])
    print('SESSAO', sess)
    print('  abriu (browser, BRT):', brt(inicio), '| 1a batida srv:', brt(beats[0]['_t']))
    print('  ultima batida (BRT):', brt(beats[-1]['_t']), '| ms_desde_abertura:', beats[-1]['ms_desde_abertura'])
    dur = (beats[-1]['_t'] - inicio).total_seconds()
    print('  duracao: %.1f s (%.0f batidas)' % (dur, len(beats)))
    gaps = [((b2['_t'] - b1['_t']).total_seconds(), b2['_t']) for b1, b2 in zip(beats, beats[1:])]
    mx = max(gaps)
    print('  maior intervalo entre batidas: %.2f s as %s BRT (limite 4 s)' % (mx[0], brt(mx[1])))
    print('  buracos >4s:', [ (round(g,2), brt(t)) for g,t in gaps if g > 4 ] or 'NENHUM')
    print()
