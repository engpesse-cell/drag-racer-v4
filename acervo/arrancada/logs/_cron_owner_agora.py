import json, datetime, collections

P="/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows=[]
for ln in open(P, encoding="utf-8"):
    ln=ln.strip()
    if not ln: continue
    try: rows.append(json.loads(ln))
    except Exception as e: print("ERR", e)

NOW=datetime.datetime.now(datetime.timezone.utc)
# usa o relogio do servidor como referencia
serv=[r["_servidor_quando"] for r in rows if r.get("_servidor_quando")]
last=datetime.datetime.fromisoformat(max(serv))
print("NOW_UTC", NOW.isoformat(), "LAST_SRV", last.isoformat())
CUT=last-datetime.timedelta(hours=3)
print("JANELA", CUT.isoformat(), "->", last.isoformat())

def ts(r):
    s=r.get("_servidor_quando") or ""
    try: return datetime.datetime.fromisoformat(s)
    except: return None

# inventario de UAs
ua_count=collections.Counter()
for r in rows:
    ua=r.get("_ua") or (r.get("ambiente") or {}).get("ua") or ""
    ua_count[ua]+=1
print("\n=== UAs no arquivo (por linhas de batida) ===")
for ua,c in ua_count.most_common():
    print(c, "|", ua[:130])

sess=collections.defaultdict(list)
for r in rows:
    sess[r.get("sessao")].append(r)

print("\n=== SESSOES ===")
for sid, rs in sess.items():
    rs.sort(key=lambda x: (ts(x) or datetime.datetime.min.replace(tzinfo=datetime.timezone.utc), x.get("ms_desde_abertura") or 0))
    uas=set((r.get("_ua") or (r.get("ambiente") or {}).get("ua") or "") for r in rs)
    first=ts(rs[0]); lastr=ts(rs[-1])
    owner = any(("Macintosh" in u or "iPhone" in u) for u in uas)
    print(f"{sid} | n={len(rs)} | {first} -> {lastr} | owner={owner}")
    for u in uas: print("      UA:", u[:130])
