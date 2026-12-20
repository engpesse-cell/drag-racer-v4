import json, datetime, sys

P="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

rows=[]
bad=0
with open(P, encoding="utf-8", errors="replace") as f:
    for i,line in enumerate(f,1):
        line=line.strip()
        if not line: continue
        try:
            d=json.loads(line)
        except Exception:
            bad+=1; continue
        d["_ln"]=i
        ts=d.get("_servidor_quando")
        try:
            d["_t"]=datetime.datetime.fromisoformat(ts)
        except Exception:
            bad+=1; continue
        rows.append(d)

print("linhas totais:", len(rows), "ruins:", bad)
print("agora UTC:", now.isoformat(), " corte:", cut.isoformat())
print("primeiro:", rows[0]["_t"], "ultimo:", rows[-1]["_t"])

uasets={}
for d in rows:
    ua=d.get("_ua","")
    key = "MAC" if "Macintosh" in ua else ("IPHONE" if "iPhone" in ua else ("Linux-Headless" if "Headless" in ua else "outro"))
    uasets[key]=uasets.get(key,0)+1
print("UA buckets:", uasets)

# sessoes do dono
own=[d for d in rows if ("Macintosh" in d.get("_ua","") or "iPhone" in d.get("_ua",""))]
print("batidas dono (arquivo todo):", len(own))
recent=[d for d in own if d["_t"]>=cut]
print("batidas dono ultimas 3h:", len(recent))

# tambem todas as sessoes recentes (qualquer UA)
allrec=[d for d in rows if d["_t"]>=cut]
print("todas batidas 3h:", len(allrec))
sess_all={}
for d in allrec:
    s=d.get("sessao","?")
    sess_all.setdefault(s, []).append(d)
for s,v in sorted(sess_all.items(), key=lambda kv: kv[1][0]["_t"]):
    ua=v[0].get("_ua","")[:60]
    print(f"  {s} n={len(v)} {v[0]['_t']} -> {v[-1]['_t']} ua={ua}")
