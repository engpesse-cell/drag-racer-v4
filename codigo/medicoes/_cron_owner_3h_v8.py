#!/usr/bin/env python3
import json, sys, datetime, glob, collections

AGORA = None  # set below

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))

def parse(ts):
    try:
        return datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))
    except Exception:
        return None

records = []
bad = 0
for f in files:
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln or not ln.startswith('{'):
                bad += 1
                continue
            try:
                d = json.loads(ln)
            except Exception:
                bad += 1
                continue
            t = parse(d.get('_servidor_quando') or d.get('quando') or '')
            if not t:
                bad += 1
                continue
            d['_t'] = t
            records.append(d)

records.sort(key=lambda r: r['_t'])
if not records:
    print('NENHUM REGISTRO'); sys.exit()

now = records[-1]['_t']
corte = now - datetime.timedelta(hours=3)
print('agora_servidor(UTC):', now.isoformat(), '| corte:', corte.isoformat())
print('registros total:', len(records), '| descartados:', bad)
print('na janela 3h:', sum(1 for r in records if r['_t'] >= corte))

UAS = collections.Counter()
for r in records:
    if r['_t'] >= corte:
        UA = r.get('_ua') or ''
        UAS[(UA[:90], r.get('_ip') or r.get('ip'))] += 1
print('\n--- UA/IP na janela ---')
for k, v in UAS.most_common(30):
    print(v, k)
print('\n--- campos disponiveis ---')
print(sorted(records[-1].keys()))
