import json, glob, datetime, collections
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass
by=collections.OrderedDict()
for r in rows: by.setdefault(r.get('sessao'), []).append(r)
for s, rs in by.items():
    ua='MAC' if 'Macintosh' in (rs[0].get('_ua') or '') else 'HEADLESS'
    errs=set()
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[erro]' in l: errs.add(l.strip())
    if errs: print(s, ua, errs)
