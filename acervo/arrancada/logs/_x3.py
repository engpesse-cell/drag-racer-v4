import json
from datetime import datetime, timezone

P = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
recs = [json.loads(l) for l in open(P, encoding="utf-8") if l.strip()]
def ts(r): return datetime.fromisoformat(r["_servidor_quando"])

for sid in ("smwk4srkr45mye", "smwk6bp5grps64"):
    rs = [r for r in recs if r.get("sessao") == sid]
    rs.sort(key=ts)
    print("#" * 80)
    print("SESSAO", sid, len(rs), "regs")
    t0 = ts(rs[0])
    for r in rs:
        print(f"\n--- {ts(r).strftime('%H:%M:%S.%f')[:-3]}  (+{(ts(r)-t0).total_seconds():.1f}s)  tipo={r.get('tipo')} motivo={r.get('motivo')} ms_desde_abertura={r.get('ms_desde_abertura')} enviados={r.get('enviados')}")
        for ln in (r.get("linhas") or []):
            print("      ", ln[:300])
    print()

# checar se aparece algo depois com outro sessao id / mesmo ip
print("#" * 80)
print("Todas as linhas entre 03:26 e 03:30 (qualquer UA):")
for r in recs:
    t = ts(r)
    if datetime(2026,11,17,3,26,tzinfo=timezone.utc) <= t <= datetime(2026,11,17,3,30,tzinfo=timezone.utc):
        print(f"  {t.strftime('%H:%M:%S')} {r.get('sessao')} {r.get('tipo')} ua={r.get('_ua','')[:40]}")
print()
print("Todas as linhas entre 04:09 e 04:15:")
for r in recs:
    t = ts(r)
    if datetime(2026,11,17,4,9,tzinfo=timezone.utc) <= t <= datetime(2026,11,17,4,15,tzinfo=timezone.utc):
        print(f"  {t.strftime('%H:%M:%S')} {r.get('sessao')} {r.get('tipo')} motivo={r.get('motivo')} ua={r.get('_ua','')[:40]}")
