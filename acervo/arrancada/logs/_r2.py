import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
since = now - datetime.timedelta(hours=3)

def parse(ts):
    try: return datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))
    except Exception: return None

rows = []
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(f, encoding="utf-8", errors="replace") as fh:
        for ln, line in enumerate(fh, 1):
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            d["_arq"]=f.split("/")[-1]; d["_ln"]=ln
            rows.append(d)

def ua_of(d):
    u = d.get("_ua") or (d.get("ambiente") or {}).get("ua") or ""
    return u

sess = collections.defaultdict(list)
for d in rows:
    ua = ua_of(d)
    if not ("Macintosh" in ua or "iPhone" in ua): continue
    sess[d.get("sessao","?")].append(d)

out=[]
for sid, rs in sess.items():
    rs.sort(key=lambda r: (r.get("_servidor_quando") or "", r.get("ms_desde_abertura") or 0))
    times = [parse(r["_servidor_quando"]) for r in rs if r.get("_servidor_quando")]
    times = [t for t in times if t]
    if not times: continue
    first, last = times[0], times[-1]
    ua = ua_of(rs[0])
    out.append((first, sid, ua, rs))

out.sort()

print(f"{'INICIO(UTC)':20s} {'INICIO(BR)':19s} {'SESS':16s} {'N':5s} {'DUR(s)':7s} UA")
for first, sid, ua, rs in out:
    br = first - datetime.timedelta(hours=3)
    dur = (parse(rs[-1]["_servidor_quando"]) - first).total_seconds() if rs[-1].get("_servidor_quando") else 0
    tag = "MAC" if "Macintosh" in ua else "IPH"
    novo = " <<< ULTIMAS 3H" if first >= since else ""
    print(f"{first.strftime('%Y-%m-%d %H:%M:%S'):20s} {br.strftime('%Y-%m-%d %H:%M:%S'):19s} {sid:16s} {len(rs):<5d} {dur:<7.0f} {tag}{novo}")

print("\n=== sessoes dentro da janela de 3h ===")
sel = [o for o in out if o[0] >= since]
print(len(sel))
for first, sid, ua, rs in sel:
    print(sid, first.isoformat(), len(rs), ua[:60])
