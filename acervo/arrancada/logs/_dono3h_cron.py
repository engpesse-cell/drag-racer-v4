import json, glob, os
from datetime import datetime, timezone, timedelta

CET = timezone(timedelta(hours=1))
agora = datetime.now(timezone.utc)
corte = agora - timedelta(hours=3)

def parse_ts(t):
    if not t: return None
    t = t.replace('Z', '+00:00')
    try:
        return datetime.fromisoformat(t)
    except Exception:
        return None

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for n, line in enumerate(fh, 1):
            line = line.strip()
            if not line: continue
            try:
                j = json.loads(line)
            except Exception:
                continue
            ts = parse_ts(j.get('_servidor_quando'))
            if ts is None: continue
            j['_ts'] = ts
            j['_file'] = os.path.basename(f)
            j['_line'] = n
            rows.append(j)

print('total linhas parseadas:', len(rows))
print('janela: >= ', corte.astimezone(CET).isoformat(), '(CET)')

recentes = [r for r in rows if r['_ts'] >= corte]
print('linhas na janela 3h:', len(recentes))

OWNER = ('macintosh', 'iphone')
def eh_dono(ua):
    if not ua: return False
    u = ua.lower()
    return ('macintosh' in u) or ('iphone' in u)

sessoes_all = {}
for r in rows:
    s = r.get('sessao') or 'sem-id'
    sessoes_all.setdefault(s, []).append(r)

dono_s = {}
for s, evs in sessoes_all.items():
    evs.sort(key=lambda x: x['_ts'])
    ua = evs[0].get('_ua') or (evs[0].get('ambiente') or {}).get('ua') or ''
    if eh_dono(ua):
        ult = evs[-1]['_ts']
        if ult >= corte:
            dono_s[s] = evs

print('sessoes do dono na janela:', len(dono_s))
for s, evs in sorted(dono_s.items(), key=lambda kv: kv[1][0]['_ts']):
    print('  ', s, evs[0]['_ts'].astimezone(CET).strftime('%H:%M:%S'), '->', evs[-1]['_ts'].astimezone(CET).strftime('%H:%M:%S'), 'linhas=', len(evs), 'ua=', (evs[0].get('_ua') or '')[:70])
