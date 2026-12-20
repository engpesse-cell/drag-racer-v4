import json, datetime as dt
from collections import OrderedDict

ARQ = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
AGORA = dt.datetime(2026, 11, 17, 20, 41, tzinfo=dt.timezone.utc)
CORTE = AGORA - dt.timedelta(hours=3)

sessoes = OrderedDict()
for ln in open(ARQ, encoding="utf-8", errors="replace"):
    ln = ln.strip()
    if not ln:
        continue
    try:
        r = json.loads(ln)
    except Exception:
        continue
    amb = r.get("ambiente") or {}
    ts = r.get("_servidor_quando")
    if not ts:
        continue
    t = dt.datetime.fromisoformat(ts)
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    d = sessoes.setdefault(r.get("sessao"), {"ua": amb.get("ua") or "", "plataforma": amb.get("plataforma"),
        "url": amb.get("url"), "tela": amb.get("tela"), "janela": amb.get("janela"),
        "ip": r.get("_ip"), "amb": amb.get("quando"), "pcs": []})
    d["pcs"].append((t, r.get("ms_desde_abertura") or 0, r.get("linhas") or []))

def dono(ua):
    return "Macintosh" in ua or "iPhone" in ua

print("CORTE =", CORTE.isoformat(), "= 18:41 CET\n")
for sid, d in sessoes.items():
    if not dono(d["ua"]):
        continue
    pcs = sorted(d["pcs"])
    dentro = [p for p in pcs if p[0] >= CORTE]
    if not dentro:
        continue
    print("=" * 78)
    print(f"SESSAO {sid}  plat={d['plataforma']} tela={d['tela']} janela={d['janela']} url={d['url']}")
    print(f"  UA: {d['ua'][:130]}")
    print(f"  batidas dentro: {len(dentro)} | total sessao: {len(pcs)} | amb.quando={d['amb']}")
    t0, t1 = dentro[0][0], dentro[-1][0]
    print(f"  abre {t0.isoformat()}  ({(t0+dt.timedelta(hours=1)).strftime('%H:%M:%S')} CET)  "
          f"fecha {t1.isoformat()}  ({(t1+dt.timedelta(hours=1)).strftime('%H:%M:%S')} CET)  dur={(t1-t0).total_seconds():.0f}s")
    # gaps
    gaps = []
    for a, b in zip(pcs, pcs[1:]):
        g = (b[0] - a[0]).total_seconds()
        if g > 4:
            gaps.append((g, a, b))
    if gaps:
        for g, a, b in gaps:
            print(f"  GAP {g:.1f}s  de {a[0].isoformat()} ate {b[0].isoformat()}  "
                  f"(aba estava em +{a[1]/1000:.0f}s -> +{b[1]/1000:.0f}s)")
    else:
        print("  GAP: nenhum >4s")
    # scripts / globais / build
    seen = set()
    for p in pcs:
        for l in p[2]:
            if "[scripts]" in l or "[globais]" in l or "[build]" in l:
                if l not in seen:
                    seen.add(l)
                    print("  SCRIPT/GB:", l[:340])
    # eventos
    evs = []
    for p in pcs:
        for l in p[2]:
            if any(x in l for x in ("[scripts]", "[globais]", "[build]", "[tempo]", "[init]", "[batida]")):
                continue
            evs.append((p[0], p[1], l))
    ded = []
    for t, ms, l in evs:
        if ded and ded[-1][2] == l:
            continue
        ded.append((t, ms, l))
    print(f"  EVENTOS distintos={len(ded)}  ultimos 5:")
    for t, ms, l in ded[-5:]:
        print(f"    {t.isoformat()} +{ms/1000:.1f}s  {l[:200]}")
    # linha exata de morte: ultimas linhas da ultima batida
    print("  ultima batida linhas:", len(pcs[-1][2]))
    for l in pcs[-1][2][-6:]:
        print("     [fim]", l[:220])
print("\nfim")
