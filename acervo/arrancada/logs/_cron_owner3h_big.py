import json, datetime, collections, hashlib, os, re

F = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = datetime.timezone(datetime.timedelta(hours=-3))
SID = "smwl0dq8j9m6vo"

rows = []
for ln in open(F, encoding="utf-8", errors="replace"):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    if (d.get("sessao") or "") == SID:
        ts = datetime.datetime.fromisoformat(d["_servidor_quando"].replace("Z", "+00:00"))
        rows.append((ts, d))
rows.sort(key=lambda x: x[0])
t0 = rows[0][0]
prev = t0
print("TABELA batida | offset_s | gap_s | eventos (sem TRAVA)")
for ts, d in rows:
    gap = (ts - prev).total_seconds()
    prev = ts
    off = (ts - t0).total_seconds()
    evs = []
    for l in d.get("linhas") or []:
        if "[TRAVA]" in l:
            continue
        evs.append(l[:80])
    if gap > 4 or evs:
        print(f"{ts.astimezone(BRT).strftime('%H:%M:%S')} off={off:7.1f} gap={gap:5.1f} ms_ab={d.get('ms_desde_abertura')} | " + " || ".join(evs[:3]))

# ---- BUILD ----
print("\n=== BUILD ===")
vers = json.load(open("/root/arrancada/versoes.json"))
print("versoes.json gerado:", vers["gerado"], "arquivos:", len(vers["arquivos"]))
rep = None
for ts, d in rows:
    for l in d.get("linhas") or []:
        if "[build]" in l:
            rep = l
if rep:
    j = json.loads(rep[rep.index("{"):])
    print("reportado gerado:", j.get("gerado"), "arquivos:", len(j.get("arquivos") or {}))
    ra, rb = dict(vers["arquivos"]), dict(j.get("arquivos") or {})
    difs = [(k, ra.get(k), rb.get(k)) for k in sorted(set(ra) | set(rb)) if ra.get(k) != rb.get(k)]
    print("diffs versoes vs reportado:", difs if difs else "NENHUM (identico)")

# hash real dos arquivos servidos
print("\n=== HASH REAL DOS ARQUIVOS ===")
base = "/root/arrancada"
for nome, h in vers["arquivos"].items():
    p = os.path.join(base, nome)
    if os.path.exists(p):
        real = hashlib.sha256(open(p, "rb").read()).hexdigest()[:8]
        flag = "OK" if real == h else "DIFERENTE"
        print(f"{nome:24s} versoes={h} real={real} {flag}")
    else:
        print(f"{nome:24s} versoes={h} ARQUIVO_NAO_ENCONTRADO")
