import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
since = now - datetime.timedelta(hours=3)
print("agora(UTC):", now.isoformat())
print("janela desde(UTC):", since.isoformat())
print("="*70)

def parse(ts):
    return datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))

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
print("total linhas parseadas:", len(rows))

# gather UA info
uas = collections.Counter()
for d in rows:
    ua = d.get("_ua","") or (d.get("ambiente") or {}).get("ua","")
    uas[ua]+=1
print("\n=== UAs distintos ===")
for ua,c in uas.most_common():
    print(f"{c:6d}  {ua[:150]}")
