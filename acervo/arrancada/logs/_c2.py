import json, datetime, glob

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
rows=[]
for p in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(p, encoding="utf-8", errors="replace") as f:
        for line in f:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            try: d["_t"]=datetime.datetime.fromisoformat(d["_servidor_quando"])
            except Exception: continue
            rows.append(d)

def isowner(d):
    ua=d.get("_ua","")
    return ("Macintosh" in ua) or ("iPhone" in ua)

own=[d for d in rows if isowner(d)]
rec=[d for d in own if d["_t"]>=cut]
print("=== DONO (todo arquivo) por sessao ===")
groups={}
for d in own: groups.setdefault(d.get("sessao","?"),[]).append(d)
for s,v in sorted(groups.items(), key=lambda kv: kv[1][0]["_t"]):
    print(f"{s}: n={len(v)} {v[0]['_t'].astimezone(datetime.timezone(datetime.timedelta(hours=1))).strftime('%H:%M:%S')} -> {v[-1]['_t'].astimezone(datetime.timezone(datetime.timedelta(hours=1))).strftime('%H:%M:%S')} ua={v[0].get('_ua','')[:70]}")

print()
print("=== DONO ultimas 3h: %d batidas ===" % len(rec))
for d in rec:
    amb=d.get("ambiente") or {}
    if isinstance(amb,str):
        try: amb=json.loads(amb)
        except Exception: amb={}
    print(f"[{d['_t'].astimezone(datetime.timezone(datetime.timedelta(hours=1))).strftime('%H:%M:%S')}] sess={d.get('sessao')} tipo={d.get('tipo')} motivo={d.get('motivo')} ms={d.get('ms_desde_abertura')} enviados={d.get('enviados')} tela={amb.get('tela')} url={amb.get('url')}")
