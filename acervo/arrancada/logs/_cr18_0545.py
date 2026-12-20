#!/usr/bin/env python3
import json, glob, os
from datetime import datetime, timezone, timedelta

AGORA = datetime.now(timezone.utc)
CORTE = AGORA - timedelta(hours=3)

def ts(s):
    if not s: return None
    try:
        return datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception:
        return None

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
print("AGORA UTC:", AGORA.isoformat(), "| CORTE:", CORTE.isoformat())
print("arquivos:", [os.path.basename(f) for f in files])

recs = []
bad = 0
for f in files:
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for line in fh:
            line=line.strip()
            if not line: continue
            try:
                d = json.loads(line)
            except Exception:
                bad += 1
                continue
            t = ts(d.get('_servidor_quando'))
            if t is None: continue
            if t < CORTE - timedelta(hours=1):  # keep a bit of margin for session start
                continue
            recs.append((t, d))

print("linhas lidas na janela estendida:", len(recs), "| ruins:", bad)

def is_dono(ua):
    ua = (ua or '')
    return ('Macintosh' in ua) or ('iPhone' in ua)

dono = [(t,d) for t,d in recs if is_dono(d.get('_ua') or d.get('ambiente',{}).get('ua'))]
print("linhas com UA dono:", len(dono))

from collections import Counter
c = Counter(d.get('_ua','')[:90] for t,d in dono)
for k,v in c.most_common(20):
    print(v, "|", k)

# sessões
sess = {}
for t,d in dono:
    s = d.get('sessao') or 'sem-id'
    sess.setdefault(s, []).append((t,d))

print("\nSESSOES DONO:", len(sess))
for s, lst in sorted(sess.items(), key=lambda kv: kv[1][0][0]):
    lst.sort(key=lambda x: x[0])
    ini, fim = lst[0][0], lst[-1][0]
    print("\n=== sessao", s, "| linhas", len(lst), "|", ini.isoformat(), "->", fim.isoformat(), "|", int((fim-ini).total_seconds()), "s")
    print("dentro da janela 3h?", ini >= CORTE)
