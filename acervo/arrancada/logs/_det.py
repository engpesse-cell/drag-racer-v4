import json, glob, datetime
rows=[]
for f in ['/root/arrancada/logs/acessos-2026-11-17.jsonl']:
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass
rs=[r for r in rows if r.get('sessao')=='smwk1eshja5zbg']
rs.sort(key=lambda r:r.get('_servidor_quando'))
seen=set()
for r in rs:
    for l in (r.get('linhas') or []):
        k=l.strip()
        if k in seen: continue
        seen.add(k); print(r.get('_servidor_quando')[11:19], k[:190])
