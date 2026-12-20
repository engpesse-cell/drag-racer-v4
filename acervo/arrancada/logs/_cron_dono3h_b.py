import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

def p(s):
    if not s: return None
    try: return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except Exception: return None

rows = []
for f in sorted(glob.glob("/root/arrancada/logs/acessos-*.jsonl")):
    with open(f, encoding="utf-8") as fh:
        for ln, line in enumerate(fh, 1):
            line = line.strip()
            if not line: continue
            try: d = json.loads(line)
            except Exception: continue
            amb = d.get("ambiente") or {}
            ua = amb.get("ua") or d.get("_ua") or ""
            srv = p(d.get("_servidor_quando"))
            if srv is None: continue
            d["_srv"] = srv
            d["_abre"] = p(amb.get("quando"))
            d["_ua"] = ua
            d["_file"] = f; d["_ln"] = ln
            rows.append(d)

print("AGORA_UTC", now.isoformat())
print("CORTE", cut.isoformat())
print("ARQUIVO 17 primeira/ultima servidor:",
      min(r["_srv"] for r in rows if r["_file"].endswith("17.jsonl")).isoformat(),
      max(r["_srv"] for r in rows if r["_file"].endswith("17.jsonl")).isoformat())
print("ARQUIVO 18 primeira/ultima servidor:",
      min(r["_srv"] for r in rows if r["_file"].endswith("18.jsonl")).isoformat(),
      max(r["_srv"] for r in rows if r["_file"].endswith("18.jsonl")).isoformat())

owner = [r for r in rows if ("Macintosh" in r["_ua"] or "iPhone" in r["_ua"])]
print("DONO_TOTAL", len(owner))

# todas as sessões do dono
sess = collections.OrderedDict()
for r in sorted(owner, key=lambda x: x["_srv"]):
    sess.setdefault(r["sessao"], []).append(r)

print("\n== TODAS AS SESSOES DO DONO (abertura UTC -> ultima batida UTC) ==")
for s, rs in sess.items():
    ab = rs[0]["_abre"] or rs[0]["_srv"]
    print(f"{s} | abre {ab.isoformat()} | beats {len(rs)} | ultima_srv {rs[-1]['_srv'].isoformat()} | ms_max {max((x.get('ms_desde_abertura') or 0) for x in rs)}")

sel = {s: rs for s, rs in sess.items() if (rs[0]["_abre"] or rs[0]["_srv"]) >= cut}
print("\nSESSOES_NOVAS_3H", list(sel.keys()))

out = {}
for s, rs in sel.items():
    out[s] = [{"srv": r["_srv"].isoformat(), "abre": (r["_abre"].isoformat() if r["_abre"] else None),
               "ms": r.get("ms_desde_abertura"), "env": r.get("enviados"), "tipo": r.get("tipo"),
               "motivo": r.get("motivo"), "url": (r.get("ambiente") or {}).get("url"),
               "plataforma": (r.get("ambiente") or {}).get("plataforma"),
               "tela": (r.get("ambiente") or {}).get("tela"),
               "ua": r["_ua"], "linhas": r.get("linhas") or [],
               "file": r["_file"], "ln": r["_ln"]} for r in rs]
json.dump(out, open("/tmp/dono_novas.json","w"), ensure_ascii=False, indent=1)
print("dump ok")
