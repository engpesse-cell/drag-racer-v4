import json, re, datetime
BRT = datetime.timezone(datetime.timedelta(hours=-3))
rel = re.compile(r"\+(\d+)ms")
rows = [json.loads(l) for l in open("/root/arrancada/logs/acessos-2026-11-17.jsonl") if l.strip()]
for r in rows:
    r["_srv"] = datetime.datetime.fromisoformat(r["_servidor_quando"])
EVT = ("[pointerdown]", "[click]", "[touch", "[tela]")
ALVO = re.compile(r"alvo=([^|]+)")
for sid in ["smwkh31lwk600u", "smwkh4hwv9n8pe", "smwkicrgynqmbg", "smwkieeefjcc1m"]:
    g = [r for r in rows if r.get("sessao") == sid]
    g.sort(key=lambda r: r["_srv"])
    vistos, linhas = set(), []
    for r in g:
        for l in r.get("linhas", []):
            if l not in vistos:
                vistos.add(l); linhas.append(l)
    ev = [l for l in linhas if any(t in l for t in EVT)]
    ev.sort(key=lambda l: int(rel.search(l).group(1)) if rel.search(l) else 0)
    travas = [l for l in linhas if "[TRAVA]" in l]
    print(f"\n### {sid} | batidas={len(g)} | {g[0]['_srv'].astimezone(BRT).strftime('%H:%M:%S')}-{g[-1]['_srv'].astimezone(BRT).strftime('%H:%M:%S')} BRT"
          f" | ult_ms={(g[-1].get('ms_desde_abertura') or 0)/1000:.0f}s | eventos={len(ev)} | travas={len(travas)}")
    print("  ultimos 6 eventos (ms | tipo | alvo):")
    for l in ev[-6:]:
        t = rel.search(l).group(1) if rel.search(l) else "?"
        tipo = l.split("]", 1)[0].split(None, 1)[-1]
        a = ALVO.search(l)
        print(f"   +{t}ms {tipo:14s} {a.group(1).strip()[:95] if a else ''}")
    if travas:
        print("  travas:", travas[-2:])
