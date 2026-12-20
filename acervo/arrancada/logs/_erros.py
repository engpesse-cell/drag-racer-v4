import json, glob, datetime, collections, re
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass
mac=[r for r in rows if 'Macintosh' in (r.get('_ua') or '') ]
pat=re.compile(r'\[erro|\[error|Uncaught|not a function|is not defined|preview|3d', re.I)
hits=collections.Counter()
for r in mac:
    for l in (r.get('linhas') or []):
        if pat.search(l):
            hits[l.strip()[:200]]+=1
for k,v in hits.most_common(25): print(v,'|',k)
print("\n--- tags presentes nas linhas do dono ---")
tags=collections.Counter()
for r in mac:
    for l in (r.get('linhas') or []):
        m=re.search(r'\[([a-zA-Z0-9_]+)\]', l)
        if m: tags[m.group(1)]+=1
print(tags.most_common(30))
