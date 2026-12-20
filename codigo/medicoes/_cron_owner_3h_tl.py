#!/usr/bin/env python3
import json, glob, sys, re
from datetime import datetime, timezone
SID = sys.argv[1] if len(sys.argv) > 1 else 'smwl331qkpxtm0'
rows=[]
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    for line in open(f,errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        if d.get('sessao')!=SID: continue
        t=datetime.fromisoformat(d['_servidor_quando'].replace('Z','+00:00'))
        rows.append((t,d))
rows.sort(key=lambda x:x[0])
t0=rows[0][0]
seen=set()
print(f"# {SID}: {len(rows)} registros, de {t0.isoformat()} a {rows[-1][0].isoformat()}")
for t,d in rows:
    rel=(t-t0).total_seconds()
    tipo=d.get('tipo'); mot=d.get('motivo') or ''
    print(f"\n--- batida +{rel:7.1f}s tipo={tipo}/{mot} ms_abertura={d.get('ms_desde_abertura')} enviados={d.get('enviados')}")
    for ln in (d.get('linhas') or []):
        key=re.sub(r'^\+?\d+ms ','',ln)
        if key in seen: continue
        seen.add(key)
        print("   "+ln[:260])
