import json, datetime, collections

LOG = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
rows = []
for line in open(LOG):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    s = d.get("_servidor_quando")
    if not s:
        continue
    d["_t"] = datetime.datetime.fromisoformat(s)
    rows.append(d)
now = max(r["_t"] for r in rows)
print("agora:", now.isoformat())
print("ultima linha sessao:", rows[-1].get("sessao"), "| UA:", (rows[-1].get("_ua") or "")[:90])

def brt(t): return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

# linha unica: dedupe por (sessao, texto) mantendo ordem de ms
def eventos(rs):
    vistos = set(); out = []
    for r in rs:
        for ln in (r.get("linhas") or []):
            key = ln
            if key in vistos: continue
            vistos.add(key); out.append((r["_t"], ln))
    return out

for sid in ["smwkieeefjcc1m", "smwkprz3k9scly"]:
    rs = sorted([r for r in rows if r.get("sessao") == sid], key=lambda x: x["_t"])
    print("\n" + "=" * 70)
    print("SESSAO", sid, "| beats:", len(rs), "| BRT", brt(rs[0]["_t"]), "->", brt(rs[-1]["_t"]),
          "| dur %.0fs" % (rs[-1]["_t"] - rs[0]["_t"]).total_seconds())
    ev = eventos(rs)
    print("linhas distintas:", len(ev))
    erros = [(t, l) for t, l in ev if "[promise]" in l or "[erro" in l or "[error" in l]
    print("ERROS JS distintos:", len(erros))
    for t, l in erros[:6]:
        print("   ", brt(t), "|", l[:160])
    clicks = [(t, l) for t, l in ev if "[click]" in l or "[pointerdown]" in l or "[touchend]" in l]
    telas = [(t, l) for t, l in ev if "[tela]" in l]
    print("cliques distintos:", len(clicks), "| trocas de tela:", len(telas))
    print("ultimos 5 eventos reais:")
    reais = [(t, l) for t, l in ev if any(k in l for k in ("[click]", "[pointerdown]", "[touchend]", "[tela]", "[promise]"))]
    for t, l in reais[-5:]:
        print("   ", brt(t), "|", l[:170])
    # gaps realign: recalcular usando beats
    print("gap max entre batidas: %.1fs" % max((rs[i]["_t"] - rs[i-1]["_t"]).total_seconds() for i in range(1, len(rs))))
    # ms_desde_abertura do ultimo
    print("ultimo ms_desde_abertura:", rs[-1].get("ms_desde_abertura"))
