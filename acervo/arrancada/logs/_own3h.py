import json, sys, datetime

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("AGORA_UTC", now.isoformat())
print("CORTE_UTC", cut.isoformat())

def ts(r):
    s = r.get("_servidor_quando")
    if not s: return None
    return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))

rows = []
uas = {}
with open(PATH, encoding="utf-8", errors="replace") as f:
    for i, line in enumerate(f, 1):
        line = line.strip()
        if not line: continue
        try: r = json.loads(line)
        except Exception: continue
        t = ts(r)
        u = r.get("_ua","")
        key = u[:70]
        uas.setdefault(key, 0)
        uas[key] += 1
        if "Macintosh" in u or "iPhone" in u:
            rows.append((i, t, r))

print("\n=== UA CATALOGO ===")
for k,v in sorted(uas.items(), key=lambda x:-x[1]):
    print(v, "|", k)

print("\nTOTAL LINHAS DONO (arquivo todo):", len(rows))
own = [x for x in rows if x[1] and x[1] >= cut]
print("DONO ULTIMAS 3H:", len(own))
if own:
    print("primeira:", own[0][1].isoformat(), "ultima:", own[-1][1].isoformat())
    sessoes = {}
    for idx,t,r in own:
        sessoes.setdefault(r.get("sessao"), []).append((idx,t,r))
    for s, items in sessoes.items():
        print("\nSESSAO", s, "batidas:", len(items),
              "de", items[0][1].isoformat(), "a", items[-1][1].isoformat(),
              "ua:", items[0][2].get("_ua","")[:80])
