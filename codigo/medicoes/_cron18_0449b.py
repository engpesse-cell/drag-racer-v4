import json, glob, datetime, collections

ua_count = collections.Counter()
plat = collections.Counter()
n = 0
bad = 0
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            n += 1
            try:
                r = json.loads(ln)
            except Exception:
                bad += 1
                continue
            a = r.get('ambiente') or {}
            ua_count[(a.get('ua') or r.get('_ua') or '-')[:110]] += 1
            plat[(a.get('plataforma') or '-', a.get('tela') or '-')] += 1

print("linhas:", n, "json ruim:", bad)
print("\n=== UAs ===")
for u, c in ua_count.most_common(40):
    print(c, "|", u)
print("\n=== plataforma/tela ===")
for k, c in plat.most_common(20):
    print(c, "|", k)
