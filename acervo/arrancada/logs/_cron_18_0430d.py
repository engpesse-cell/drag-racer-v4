import json, glob, datetime
def parse(ts):
    try: return datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))
    except Exception: return None
rows=[]
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    for line in open(f, errors="replace"):
        line=line.strip()
        if not line: continue
        try: j=json.loads(line)
        except Exception: continue
        amb=j.get("ambiente") or {}
        ua=amb.get("ua") or j.get("_ua") or ""
        if not ("Macintosh" in ua or "iPhone" in ua): continue
        if j.get("sessao"): continue
        ts=parse(amb.get("quando") or "") or parse(j.get("_servidor_quando") or "")
        rows.append((ts,f,j,ua))
rows.sort(key=lambda r:(r[0] or datetime.datetime.min.replace(tzinfo=datetime.timezone.utc)))
print("sem-id total", len(rows))
print("primeiro", rows[0][0], "ultimo", rows[-1][0])
for ts,f,j,ua in rows[-8:]:
    amb=j.get("ambiente") or {}
    print("---",ts,ts.astimezone(),"tipo",j.get("tipo"),"ms",j.get("ms_desde_abertura"),"env",j.get("enviados"),"| ua",ua[13:60],"| plat",amb.get("plataforma"),"| arquivo",f.split('/')[-1])
    print("     keys:",list(j.keys())[:12])
    for l in (j.get("linhas") or [])[:4]: print("     L:",l[:150])
