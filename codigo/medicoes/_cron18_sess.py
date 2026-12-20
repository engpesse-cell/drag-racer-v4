import json, glob, re
from datetime import datetime, timezone, timedelta

NOW = datetime.now(timezone.utc)
CUT = NOW - timedelta(hours=3)

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln: continue
            try: recs.append(json.loads(ln))
            except Exception: pass

def ts(r):
    s = r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
    if not s: return None
    s = s.replace('Z','+00:00')
    return datetime.fromisoformat(s)

recs = [r for r in recs if ts(r)]
recs.sort(key=ts)
print("TOTAL registros:", len(recs))
print("janela:", CUT.isoformat(), "->", NOW.isoformat())

def isowner(r):
    ua = (r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
    return ('Macintosh' in ua) or ('iPhone' in ua)

win = [r for r in recs if ts(r) >= CUT]
owner = [r for r in win if isowner(r)]
print("registros na janela:", len(win), "| do dono:", len(owner))
print("="*70)

# agrupa por sessao
sessoes = {}
for r in owner:
    sessoes.setdefault(r.get('sessao'), []).append(r)

for sid, rs in sessoes.items():
    rs.sort(key=ts)
    a = ts(rs[0]); b = ts(rs[-1])
    ua = rs[0].get('_ua') or rs[0].get('ambiente',{}).get('ua','')
    print(f"\n### SESSAO {sid} | {len(rs)} registros")
    print(f"  UA: {ua[:110]}")
    amb = {}
    for r in rs:
        if r.get('ambiente'): amb = r['ambiente']; break
    print(f"  ambiente: {json.dumps(amb, ensure_ascii=False)[:400]}")
    print(f"  inicio: {a.isoformat()}  fim: {b.isoformat()}  dur: {(b-a).total_seconds():.1f}s")
    tipos = {}
    for r in rs: tipos[r.get('tipo')] = tipos.get(r.get('tipo'),0)+1
    print("  tipos:", tipos)
    # gaps
    gaps = []
    for i in range(1,len(rs)):
        d = (ts(rs[i])-ts(rs[i-1])).total_seconds()
        if d > 4:
            gaps.append((d, (ts(rs[i-1])-a).total_seconds(), (ts(rs[i])-a).total_seconds(), rs[i-1].get('motivo'), rs[i].get('motivo')))
    print(f"  GAPS>4s: {len(gaps)}")
    for g in gaps:
        print(f"     gap {g[0]:.1f}s entre t={g[1]:.0f}s e t={g[2]:.0f}s (ant={g[3]}, dep={g[4]})")
