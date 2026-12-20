#!/usr/bin/env python3
import json, glob, datetime, collections, hashlib, os

CET = datetime.timezone(datetime.timedelta(hours=1))
def cet(t): return t.astimezone(CET).strftime('%H:%M:%S')

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, errors='replace'):
        ln = ln.strip()
        if not ln.startswith('{'):
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        try:
            d['_t'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
        except Exception:
            continue
        recs.append(d)
recs.sort(key=lambda d: d['_t'])
now = recs[-1]['_t']
corte = now - datetime.timedelta(hours=3)
jan = [d for d in recs if d['_t'] >= corte]

def owner(d):
    ua = d.get('_ua') or ''
    return 'Macintosh' in ua or 'iPhone' in ua

def tipo(d):
    ua = d.get('_ua') or ''
    return 'Mac' if 'Macintosh' in ua else ('iPhone' if 'iPhone' in ua else 'outro')

ow = [d for d in jan if owner(d)]
print(f'JANELA (Brasília/CET): {cet(corte)} -> {cet(now)}  ({len(jan)} batidas totais, {len(ow)} do dono)')

# sessoes reais (ignora sem-id)
sess = collections.OrderedDict()
for d in ow:
    sid = d.get('sessao')
    if sid in (None, 'sem-id'):
        continue
    sess.setdefault(sid, []).append(d)

aberturas = [d for d in ow if d.get('sessao') == 'sem-id' and d.get('motivo') == 'abertura']
print(f'aberturas "sem-id" (page loads sem sessão): {len(aberturas)} | sessões com id: {len(sess)}')
print()

for sid, rs in sess.items():
    rs.sort(key=lambda d: d['_t'])
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    dur = (t1 - t0).total_seconds()
    print('=' * 90)
    print(f'SESSAO {sid} [{tipo(rs[0])}]  primeira={cet(t0)}  ultima={cet(t1)}  dur={dur:.0f}s  batidas={len(rs)}')
    # gaps
    gaps = []
    for a, b in zip(rs, rs[1:]):
        g = (b['_t'] - a['_t']).total_seconds()
        if g > 4:
            gaps.append((g, (a['_t'] - t0).total_seconds(), (b['_t'] - t0).total_seconds(), cet(a['_t']), cet(b['_t'])))
    if gaps:
        print('  BURACOS>4s:', len(gaps))
        for g, s0, s1, h0, h1 in gaps:
            print(f'    gap {g:6.1f}s  entre t+{s0:.0f}s e t+{s1:.0f}s   ({h0} -> {h1})')
    else:
        print('  BURACOS>4s: nenhum')
    linhas = [l for d in rs for l in (d.get('linhas') or [])]
    sc = [l for l in linhas if l.startswith('[scripts]')]
    gl = [l for l in linhas if l.startswith('[globais]')]
    print('  scripts:', (sc[0][9:].strip() if sc else 'NENHUM')[:300])
    print('  globais:', (gl[0][9:].strip() if gl else 'NENHUM')[:300])
    ev = [l for l in linhas if not l.startswith('[scripts]') and not l.startswith('[globais]')]
    print(f'  eventos={len(ev)} - ultimos 5:')
    for l in ev[-5:]:
        print('    ', l[:220])
    # ms_desde_abertura max
    ms = [d.get('ms_desde_abertura') for d in rs if isinstance(d.get('ms_desde_abertura'), int)]
    print('  ms_desde_abertura: min', min(ms) if ms else '-', 'max', max(ms) if ms else '-')
print()

print('=' * 90)
print('ABERTURAS sem sessao (page load cru) no janela:')
for d in aberturas:
    print('  ', cet(d['_t']), tipo(d), (d.get('_ua') or '')[:60])
