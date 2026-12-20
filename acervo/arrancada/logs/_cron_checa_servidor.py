import json, datetime, collections

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows = []
with open(P, encoding="utf-8", errors="replace") as f:
    for ln in f:
        ln = ln.strip()
        if not ln: continue
        try: d = json.loads(ln)
        except Exception: continue
        rows.append(d)
def ua_of(r):
    a = r.get("ambiente") or {}
    return (r.get("_ua") or a.get("ua") or "")
def ts_of(r):
    s = r.get("_servidor_quando")
    if not s: return None
    try: return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception: return None

janelas = [("06:13:50", "06:15:11"), ("06:15:54", "06:17:20"), ("06:17:32", "06:19:44"), ("06:20:08", "06:21:54")]
base = datetime.datetime(2026, 11, 17, 0, 0, 0, tzinfo=datetime.timezone.utc)

def hm(x):
    p = [int(v) for v in x.split(":")]
    while len(p) < 3: p.append(0)
    return base.replace(hour=p[0]+3, minute=p[1], second=p[2])  # BRT -> UTC

for a, b in janelas:
    t0, t1 = hm(a), hm(b)
    dentro = [r for r in rows if ts_of(r) and t0 <= ts_of(r) <= t1]
    outras = [r for r in dentro if r.get("sessao") != "smwkh4hwv9n8pe"]
    uas = collections.Counter(("Mac" if "Macintosh" in ua_of(r) else "iPhone" if "iPhone" in ua_of(r) else "outro") for r in dentro)
    sess = collections.Counter(r.get("sessao") for r in outras)
    print("BURACO %s-%s BRT (%.0fs): registros totais=%d | fora da sessao do dono=%d %s" % (
        a, b, (t1-t0).total_seconds(), len(dentro), len(outras), dict(sess)))
    print("     UA:", dict(uas))
