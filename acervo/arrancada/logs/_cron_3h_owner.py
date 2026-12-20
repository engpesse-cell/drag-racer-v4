import json, os, glob
from datetime import datetime, timezone, timedelta

FILES = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
now = datetime.now(timezone.utc)
CUT = now - timedelta(hours=3)
print("AGORA UTC:", now.isoformat(), "| CORTE 3h:", CUT.isoformat())

rows = []
bad = 0
for f in FILES:
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                d = json.loads(ln)
            except Exception:
                bad += 1
                continue
            ts = d.get('_servidor_quando')
            if not ts:
                continue
            try:
                t = datetime.fromisoformat(ts)
            except Exception:
                continue
            d['_t'] = t
            rows.append(d)

print("linhas ok:", len(rows), "| corrompidas:", bad)
print("min _t:", min(r['_t'] for r in rows).isoformat(), "| max _t:", max(r['_t'] for r in rows).isoformat())

# UA por sessao (do proprio registro, e do ambiente)
def ua_of(d):
    u = d.get('_ua') or ''
    amb = d.get('ambiente') or {}
    if not u:
        u = amb.get('ua') or ''
    return u

def is_owner(u):
    return ('Macintosh' in u) or ('iPhone' in u)

# inventario de UAs distintos
from collections import Counter, defaultdict
uas = Counter()
for r in rows:
    uas[ua_of(r)[:120]] += 1
print("\n=== UAs no log (top) ===")
for k, v in uas.most_common(15):
    print(f"{v:6d}  {k}")

# sessoes do dono (qualquer epoca)
sess_ua = {}
for r in rows:
    s = r.get('sessao')
    u = ua_of(r)
    if s and is_owner(u):
        sess_ua.setdefault(s, u)

print("\n=== sessoes com UA dono (todo o log) ===")
for s, u in sess_ua.items():
    rs = [r for r in rows if r.get('sessao') == s]
    t0, t1 = min(x['_t'] for x in rs), max(x['_t'] for x in rs)
    print(f"{s}  {t0.isoformat()} -> {t1.isoformat()}  n={len(rs)}  {u[:80]}")

json.dump([{k: (v.isoformat() if k == '_t' else v) for k, v in r.items()} for r in rows
           if r.get('sessao') in sess_ua], open('/tmp/dono_rows.json', 'w'))
print("\n-> /tmp/dono_rows.json")
