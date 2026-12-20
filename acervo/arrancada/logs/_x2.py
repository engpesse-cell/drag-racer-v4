import json
from datetime import datetime, timedelta, timezone

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)

recs = [json.loads(l) for l in open(P, encoding="utf-8") if l.strip()]
def ts(r): return datetime.fromisoformat(r["_servidor_quando"])

def is_owner(r):
    u = r.get("_ua", "") + " " + str(r.get("ambiente", {}).get("ua", ""))
    return ("Macintosh" in u) or ("iPhone" in u)

own = [r for r in recs if is_owner(r)]
sessoes = {}
for r in own:
    sessoes.setdefault(r.get("sessao", "?"), []).append(r)

for sid, rs in sessoes.items():
    rs.sort(key=ts)
    if ts(rs[-1]) < cut:
        continue
    print("=" * 78)
    print(f"SESSAO {sid}   regs={len(rs)}   UA_curto={rs[0].get('_ua','')[:60]}")
    print(f"primeira={ts(rs[0]).isoformat()}  ultima={ts(rs[-1]).isoformat()}")
    print("tipos:", sorted(set(r.get("tipo") for r in rs)))
    amb = next((r["ambiente"] for r in rs if r.get("ambiente")), {})
    print("ambiente:", json.dumps(amb, ensure_ascii=False)[:400])
    # gaps
    gaps = []
    for a, b in zip(rs, rs[1:]):
        d = (ts(b) - ts(a)).total_seconds()
        if d > 4:
            gaps.append((ts(a).strftime("%H:%M:%S"), ts(b).strftime("%H:%M:%S"), d,
                         b.get("tipo"), b.get("motivo"), b.get("ms_desde_abertura")))
    print(f"buracos >4s: {len(gaps)}")
    for g in gaps:
        print(f"   buraco de {g[2]:.1f}s entre {g[0]} e {g[1]}  (prox tipo={g[3]} motivo={g[4]} ms={g[5]})")
    print("--- linhas [scripts] / [globais] / [build] ---")
    seen = set()
    for r in rs:
        for ln in (r.get("linhas") or []):
            if any(k in ln for k in ("[scripts]", "[globais]", "[build]", "[erro]", "[falha]", "[diag]")):
                if ln not in seen:
                    seen.add(ln)
                    print("   ", ln[:600])
    print("--- EVENTOS (nao-batida / marcos) ---")
    evs = [r for r in rs if r.get("tipo") not in ("batida",) ]
    for r in evs:
        print(f"   {ts(r).strftime('%H:%M:%S.%f')[:-3]} tipo={r.get('tipo')} motivo={r.get('motivo')} ms={r.get('ms_desde_abertura')}")
    print("--- ULTIMOS 5 EVENTOS/marcos antes de morrer (do campo linhas) ---")
    last = rs[-1]
    print(f"   ultimo registro: {ts(last).strftime('%H:%M:%S')} tipo={last.get('tipo')} ms={last.get('ms_desde_abertura')}")
    # chronological list of all linhas entries with server time
    allin = []
    for r in rs:
        for ln in (r.get("linhas") or []):
            allin.append((ts(r), ln))
    # dedupe preserving order & keep newest occurrence
    ded = []
    seenset = set()
    for t, ln in reversed(allin):
        key = ln.split(" ", 1)[-1]
        if key in seenset: continue
        seenset.add(key); ded.append((t, ln))
    ded.reverse()
    for t, ln in ded[-12:]:
        print(f"   {t.strftime('%H:%M:%S')} | {ln[:220]}")
    print()
