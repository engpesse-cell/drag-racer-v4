import json, datetime, collections, re

F = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = datetime.timezone(datetime.timedelta(hours=-3))
ALVO = {"sem-id", "smwl2yo8wqua5f"}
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

for sid, rows in sess.items():
    rows.sort(key=lambda x: x[0])
    t0 = rows[0][0]
    print("#" * 80)
    print(sid, "batidas", len(rows), "ua=", rows[0][1].get("_ua")[:60])
    prev = None
    for ts, d in rows:
        gap = (ts - prev).total_seconds() if prev else 0
        prev = ts
        nl = len(set(d.get("linhas") or []))
        print(f"  {ts.astimezone(BRT).strftime('%H:%M:%S')} gap={gap:7.1f} motivo={d.get('motivo')} enviados={d.get('enviados')} ms={d.get('ms_desde_abertura')} nlin={nl}")
    print("  LINHAS DISTINTAS:")
    seen = set()
    for ts, d in rows:
        for l in d.get("linhas") or []:
            if l not in seen:
                seen.add(l)
                print("   ", l[:150])
