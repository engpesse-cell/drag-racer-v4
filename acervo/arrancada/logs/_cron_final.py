import json, datetime, collections, re, os

PATH = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = datetime.timezone(datetime.timedelta(hours=-3))
rows = [json.loads(l) for l in open(PATH, encoding="utf-8") if l.strip()]
for r in rows:
    r["_srv"] = datetime.datetime.fromisoformat(r["_servidor_quando"])
by = collections.OrderedDict()
for r in rows:
    by.setdefault(r["sessao"], []).append(r)

def brt(d): return d.astimezone(BRT).strftime("%H:%M:%S")
rel = re.compile(r"\+(\d+)ms")
EVT = ("[pointerdown]", "[click]", "[touch", "[tela]")

agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)

for sid, g in by.items():
    g.sort(key=lambda r: r["_srv"])
    ua = g[0]["_ua"]
    if "Macintosh" not in ua and "iPhone" not in ua:
        continue
    if g[-1]["_srv"] < corte:
        continue
    dev = "iPhone" if "iPhone" in ua else "Mac/Chrome-393x852"
    prim, ult = g[0], g[-1]
    ms = [r.get("ms_desde_abertura") for r in g]
    print("\n" + "#" * 70)
    print(f'{sid} [{dev}] batidas={len(g)}  {brt(prim["_srv"])} -> {brt(ult["_srv"])} BRT')
    print(f'  duracao_batidas = {(ult["_srv"]-prim["_srv"]).total_seconds():.0f}s | ultimo ms_desde_abertura = {ult.get("ms_desde_abertura",0)/1000:.0f}s')
    # gaps por ms_desde_abertura (esperado 2000) e por servidor
    gaps_ms, gaps_srv = [], []
    prev = None
    for r in g:
        m = r.get("ms_desde_abertura")
        if m is None:
            continue
        if prev is not None:
            d = (m - prev[0]) / 1000.0
            ds = (r["_srv"] - prev[1]).total_seconds()
            if d > 4:
                gaps_ms.append((prev[0] // 1000, m // 1000, round(d, 1)))
            if ds > 4:
                gaps_srv.append((m // 1000, round(ds, 1)))
        prev = (m, r["_srv"])
    print(f'  BURACO_JS>4s (de Xs p/ Ys): {gaps_ms or "nenhum"}')
    print(f'  BURACO_RECEBIMENTO>4s (no segundo Y): {gaps_srv or "nenhum"}')
    seen, linhas = set(), []
    for r in g:
        for l in r.get("linhas", []):
            if l not in seen:
                seen.add(l); linhas.append(l)
    for tag in ("[scripts]", "[globais]"):
        v = [l.split("]", 1)[1].strip() for l in linhas if tag in l]
        print(f'  {tag} {v[0] if v else "(nao enviado)"}')
    travas = [l for l in linhas if "[TRAVA]" in l]
    print(f'  TRAVA total={len(travas)} primeira={travas[0] if travas else "-"}')
    ev = [l for l in linhas if any(t in l for t in EVT)]
    ev.sort(key=lambda l: int(rel.search(l).group(1)) if rel.search(l) else 0)
    print('  ULTIMOS 5 EVENTOS:')
    for e in ev[-5:]:
        print("    ", e[:170])
    # outros marcadores relevantes nas linhas finais
    outros = [l for l in linhas if any(t in l for t in ("[erro]", "[error]", "[fim]", "pagehide", "[audio]", "[som]", "[rede]"))]
    if outros:
        print('  OUTROS:', outros[-4:])
