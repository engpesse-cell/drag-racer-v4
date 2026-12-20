import json, datetime, collections, re
P="/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows=[json.loads(l) for l in open(P,encoding="utf-8") if l.strip()]
def ts(r):
    try: return datetime.datetime.fromisoformat(r["_servidor_quando"])
    except: return None
S={}
for sid in ["smwkieeefjcc1m","smwkop4xmjc0nu","smwkoqkg001g94"]:
    rs=[r for r in rows if r.get("sessao")==sid]
    rs.sort(key=lambda x: ts(x))
    S[sid]=rs
    print("\n"+"#"*100)
    print(sid, "n=",len(rs))
    prev=None
    for r in rs:
        t=ts(r); d=(t-prev).total_seconds() if prev else 0
        print(f"  {t.strftime('%H:%M:%S.%f')[:-3]} +{d:7.1f}s ms_ab={r.get('ms_desde_abertura')} env={r.get('enviados')} motivo={r.get('motivo')} tipo={r.get('tipo')} ua_kind={'Mac' if 'Macintosh' in (r.get('_ua') or '') else ('iPhone' if 'iPhone' in (r.get('_ua') or '') else 'outro')} nlin={len(r.get('linhas') or [])}")
        prev=t
    # todas as linhas distintas coletadas
    allines=[]
    for r in rs:
        for l in (r.get("linhas") or []):
            allines.append((r.get("ms_desde_abertura"), l))
    seen=set(); out=[]
    for m,l in allines:
        k=l.strip()
        if k in seen: continue
        seen.add(k); out.append((m,l))
    print(f"  --- {len(out)} linhas distintas ---")
    for m,l in out: print(f"   [ms_ab={m}] {l[:300]}")
