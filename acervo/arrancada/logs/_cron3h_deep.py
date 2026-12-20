#!/usr/bin/env python3
import json, glob, datetime, collections, re, statistics

linhas = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if ln:
            try: linhas.append(json.loads(ln))
            except Exception: pass

def ts(l):
    try: return datetime.datetime.fromisoformat(l.get('_servidor_quando') or '')
    except Exception: return None

sess = collections.defaultdict(list)
for l in linhas:
    sess[l.get('sessao')].append(l)

for s in ['smwkr5xzd1uwek', 'smwku4v7igqfle', 'smwkprz3k9scly', 'smwkqorps7dmww', 'smwkq8w6pr1tv2']:
    ev = sorted(sess[s], key=lambda x: ts(x) or datetime.datetime.now(datetime.timezone.utc))
    t0 = ts(ev[0]); t1 = ts(ev[-1])
    print('=' * 100)
    print(s, 'batidas', len(ev), 'inicio', t0.isoformat(), 'fim', t1.isoformat(), 'dur', round((t1 - t0).total_seconds()))
    # sizes of linhas buffers
    sizes = [len(e.get('linhas') or []) for e in ev]
    print('  linhas/batida: min', min(sizes), 'max', max(sizes), 'ultimo', sizes[-1])
    # gaps distribution
    gaps = []
    for a, b in zip(ev, ev[1:]):
        d = (ts(b) - ts(a)).total_seconds()
        gaps.append(round(d, 1))
    print('  gaps>4s:', sum(1 for g in gaps if g > 4), '/', len(gaps), 'maxgap', max(gaps))
    # where do gaps happen (segundos desde abertura)
    big = [(round((ts(b) - t0).total_seconds()), round((ts(b) - ts(a)).total_seconds(), 1)) for a, b in zip(ev, ev[1:]) if (ts(b) - ts(a)).total_seconds() > 4]
    print('  primeiros 15 buracos (s_desde_abertura, dur):', big[:15])
    print('  ultimos 10 buracos:', big[-10:])
    # timeline of event lines: last record's lines, print the tail
    ls = ev[-1].get('linhas') or []
    print('  --- ultimas 8 linhas do buffer final:')
    for ln in ls[-8:]:
        print('    ', ln[:200])
    # ms_desde_abertura da ultima batida
    print('  ms_desde_abertura final:', ev[-1].get('ms_desde_abertura'), 'motivo:', ev[-1].get('motivo'))
    print('  motivos:', collections.Counter(e.get('motivo') for e in ev))
    print('  ms_desde_abertura da PRIMEIRA batida:', ev[0].get('ms_desde_abertura'))
