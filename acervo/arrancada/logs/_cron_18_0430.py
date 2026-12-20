import json, glob, re, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("AGORA UTC:", now.isoformat(), "| corte:", cut.isoformat())

def parse(ts):
    try:
        return datetime.datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except Exception:
        return None

rows = []
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    for line in open(f, errors="replace"):
        line = line.strip()
        if not line:
            continue
        try:
            j = json.loads(line)
        except Exception:
            continue
        amb = j.get("ambiente") or {}
        ua = (amb.get("ua") or j.get("_ua") or "")
        ts = parse(amb.get("quando") or "")
        if ts is None:
            ts = parse(j.get("_servidor_quando") or "")
        rows.append({"f": f, "j": j, "ua": ua, "ts": ts,
                     "sess": j.get("sessao"), "tipo": j.get("tipo")})

own = [r for r in rows if ("Macintosh" in r["ua"] or "iPhone" in r["ua"])]
print("total linhas:", len(rows), "| linhas dono:", len(own))
if own:
    print("janela dono:", min(r["ts"] for r in own if r["ts"]).isoformat(), "->", max(r["ts"] for r in own if r["ts"]).isoformat())
    by = collections.Counter(r["sess"] for r in own)
    print("sessoes dono:", dict(by))
print("UAs unicos (top):")
for ua, c in collections.Counter(r["ua"] for r in rows).most_common(8):
    print("  ", c, ua[:100])
