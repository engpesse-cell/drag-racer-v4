import json, glob, datetime, collections, os

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
recs = []
for f in files:
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                recs.append(json.loads(ln))
            except Exception:
                pass
print("total linhas parseadas:", len(recs))

# survey de UAs
uas = collections.Counter()
for r in recs:
    ua = (r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '')
    uas[ua] += 1
print("\n=== UAs distintos:", len(uas))
for ua, c in uas.most_common(40):
    tag = 'DONO?' if ('Macintosh' in ua or 'iPhone' in ua) else ''
    print(f"{c:6d}  {tag:6s} {ua[:120]}")

# time range
def ts(r):
    s = r.get('_servidor_quando') or ''
    try:
        return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception:
        return None
tss = [ts(r) for r in recs if ts(r)]
if tss:
    print("\nrange servidor:", min(tss).isoformat(), "->", max(tss).isoformat())
