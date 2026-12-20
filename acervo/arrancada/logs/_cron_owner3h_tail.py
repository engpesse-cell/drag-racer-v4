import json, datetime, collections

F = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = datetime.timezone(datetime.timedelta(hours=-3))
ALVO = ["smwl0dq8j9m6vo", "smwl05sac1ht0z", "smwl02oeehiafe", "smwl0fpmj3hh2p", "smwl0bkk9hh8sv"]
agora = datetime.datetime.now(datetime.timezone.utc)

sess = collections.defaultdict(list)
for ln in open(F, encoding="utf-8", errors="replace"):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    sid = d.get("sessao") or "sem-id"
    if sid in ALVO:
        ts = datetime.datetime.fromisoformat(d["_servidor_quando"].replace("Z", "+00:00"))
        sess[sid].append((ts, d))

for sid in ALVO:
    rows = sorted(sess[sid], key=lambda x: x[0])
    if not rows:
        print(sid, "VAZIO"); continue
    t0 = rows[0][0]
    print("#" * 90)
    print(sid, "batidas", len(rows), "abre", t0.astimezone(BRT).strftime("%H:%M:%S"),
          "fecha", rows[-1][0].astimezone(BRT).strftime("%H:%M:%S"),
          "ult_motivo=", rows[-1][1].get("motivo"), "ult_ms=", rows[-1][1].get("ms_desde_abertura"))
    print("  motivos:", dict(collections.Counter(r[1].get("motivo") for r in rows)))
    gaps = []
    for i in range(1, len(rows)):
        g = (rows[i][0] - rows[i - 1][0]).total_seconds()
        if g > 4:
            gaps.append((round((rows[i - 1][0] - t0).total_seconds(), 1), round(g, 1)))
    print("  GAPS n=%d:" % len(gaps), gaps)
    print("  intervalo batidas (seg):", sorted(round((rows[i][0] - rows[i - 1][0]).total_seconds(), 1) for i in range(1, len(rows)))[:20])
    # ultimas linhas de log da sessao
    tail = []
    for ts, d in rows[-8:]:
        for l in d.get("linhas") or []:
            tail.append((ts, l))
    print("  ULTIMAS LINHAS:")
    for ts, l in tail[-14:]:
        print("   ", ts.astimezone(BRT).strftime("%H:%M:%S"), l[:150])
    # travamentos
    travas = []
    for ts, d in rows:
        for l in d.get("linhas") or []:
            if "[TRAVA]" in l:
                travas.append((ts.astimezone(BRT).strftime("%H:%M:%S"), l))
    print("  TRAVAS n=%d ultimas:" % len(travas), travas[-5:])
