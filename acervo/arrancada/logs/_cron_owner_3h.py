import json, glob, datetime, collections

now = datetime.datetime(2026, 11, 18, 0, 19, 0, tzinfo=datetime.timezone.utc)
janela = now - datetime.timedelta(hours=3)

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for i, ln in enumerate(fh):
            ln = ln.strip()
            if not ln:
                continue
            try:
                d = json.loads(ln)
            except Exception:
                continue
            ts = d.get('_servidor_quando')
            if not ts:
                continue
            try:
                t = datetime.datetime.fromisoformat(ts.replace('Z', '+00:00'))
            except Exception:
                continue
            d['_t'] = t
            d['_arquivo'] = f.split('/')[-1]
            d['_linha'] = i + 1
            rows.append(d)

print("TOTAL REGISTROS:", len(rows))
print("PRIMEIRO:", min(r['_t'] for r in rows).isoformat())
print("ULTIMO  :", max(r['_t'] for r in rows).isoformat())
print("JANELA  :", janela.isoformat(), "->", now.isoformat())
print()

r3 = [r for r in rows if r['_t'] >= janela]
print("REGISTROS NA JANELA:", len(r3))

def ua(r):
    return r.get('_ua') or r.get('ambiente', {}).get('ua', '') or ''

uas = collections.Counter((ua(r)[:90], r.get('_arquivo')) for r in r3)
print("\n-- UAs na janela --")
for k, v in uas.most_common(30):
    print(v, "|", k[1], "|", k[0])

tipos = collections.Counter(r.get('tipo') for r in r3)
print("\n-- tipos na janela --", dict(tipos))
