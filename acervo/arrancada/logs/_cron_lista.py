import json, datetime
PATH="/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
rows=[]
for ln in open(PATH):
    ln=ln.strip()
    if not ln: continue
    try: rows.append(json.loads(ln))
    except: pass

def ua_of(d):
    a=(d.get("ambiente") or {}).get("ua")
    if a: return a
    return d.get("_ua") or ""

def ts(d):
    s=d.get("_servidor_quando")
    return datetime.datetime.fromisoformat(s) if s else None

sess={}
for d in rows:
    ua=ua_of(d)
    if not ("Macintosh" in ua or "iPhone" in ua): continue
    sess.setdefault(d.get("sessao"), {"evs":[], "ua":ua}).setdefault("ua",ua)
    sess[d.get("sessao")]["evs"].append(d)
    if "Macintosh" in ua or "iPhone" in ua: sess[d.get("sessao")]["ua"]=ua

print("== TODAS AS SESSOES DONO (hoje) ==")
recs=[]
for sid,v in sess.items():
    evs=[e for e in v["evs"] if ts(e)]
    if not evs: continue
    evs.sort(key=lambda e: ts(e))
    recs.append((ts(evs[0]), ts(evs[-1]), sid, v["ua"], len(evs), evs))
recs.sort()
for f,l,sid,ua,n,evs in recs:
    inwin = "DENTRO" if l>=cut else "fora"
    dev = "iPhone" if "iPhone" in ua else ("Mac" if "Macintosh" in ua else "?")
    print(f"{f.strftime('%H:%M:%S')} -> {l.strftime('%H:%M:%S')} UTC  {dev:6s} {sid:18s} batidas={n:4d} {inwin}")
