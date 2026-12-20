import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("AGORA_UTC", now.isoformat(), "| CORTE", cut.isoformat())

rows = []
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(f, encoding="utf-8") as fh:
        for ln, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            amb = d.get("ambiente") or {}
            ua = amb.get("ua") or d.get("_ua") or ""
            quando = amb.get("quando")
            if not quando:
                continue
            try:
                ts = datetime.datetime.fromisoformat(quando.replace("Z", "+00:00"))
            except Exception:
                continue
            d["_ts"] = ts
            d["_ua"] = ua
            d["_file"] = f
            d["_ln"] = ln
            rows.append(d)

# owner = Macintosh or iPhone
owner = [r for r in rows if ("Macintosh" in r["_ua"] or "iPhone" in r["_ua"])]
print("TOTAL_LINHAS", len(rows), "| DONO_TOTAL", len(owner))

rec = [r for r in owner if r["_ts"] >= cut]
print("DONO_ULTIMAS_3H", len(rec))

by = collections.OrderedDict()
for r in sorted(rec, key=lambda x: (x["sessao"], x["_ts"])):
    by.setdefault(r["sessao"], []).append(r)

print("SESSOES_ULTIMAS_3H", list(by.keys()))

# também mostrar a última sessão do dono de qualquer época para contexto
if not rec:
    alls = collections.OrderedDict()
    for r in sorted(owner, key=lambda x: x["_ts"]):
        alls.setdefault(r["sessao"], []).append(r)
    for s, rs in alls.items():
        print("DONO_ANTIGA", s, rs[0]["_ts"].isoformat(), "->", rs[-1]["_ts"].isoformat(), len(rs))

json.dump({s: [{"ts": r["_ts"].isoformat(), "ms": r.get("ms_desde_abertura"), "env": r.get("enviados"),
                "tipo": r.get("tipo"), "motivo": r.get("motivo"),
                "url": (r.get("ambiente") or {}).get("url"),
                "ua": r["_ua"], "linhas": r.get("linhas") or [],
                "file": r["_file"], "ln": r["_ln"]}
               for r in rs] for s, rs in by.items()},
          open("/tmp/dono_sessoes.json", "w"), ensure_ascii=False, indent=1)
print("dump /tmp/dono_sessoes.json")
