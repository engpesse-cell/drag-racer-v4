import json, datetime

LOG = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows = []
for line in open(LOG):
    line = line.strip()
    if not line:
        continue
    try: d = json.loads(line)
    except Exception: continue
    s = d.get("_servidor_quando")
    if not s: continue
    d["_t"] = datetime.datetime.fromisoformat(s)
    rows.append(d)

def brt(t): return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

def ev(rs):
    vistos=set(); out=[]
    for r in rs:
        for ln in (r.get("linhas") or []):
            if ln in vistos: continue
            vistos.add(ln); out.append((r["_t"], ln))
    return out

for sid in ["smwkieeefjcc1m","smwkprz3k9scly"]:
    rs = sorted([r for r in rows if r.get("sessao")==sid], key=lambda x:x["_t"])
    e = ev(rs)
    print("\n" + "#"*70)
    print(sid, "| beats", len(rs), "| dist", len(e))
    for t,l in e:
        if "[TRAVA]" in l: continue
        print(" %s %s" % (brt(t), l[:190]))
    # ultimas batidas: linhas vazias?
    print("-- ultimas 6 batidas: n_linhas --")
    for r in rs[-6:]:
        print("   %s ms=%s linhas=%d" % (brt(r["_t"]), r.get("ms_desde_abertura"), len(r.get("linhas") or [])))
