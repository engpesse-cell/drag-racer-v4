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
print("agora(servidor):", now.isoformat(), "| linhas:", len(rows))

def brt(t):
    return (t - datetime.timedelta(hours=3)).strftime("%H:%M:%S")

dono = [d for d in rows if "Macintosh" in (d.get("_ua") or "") or "iPhone" in (d.get("_ua") or "")]
by = collections.defaultdict(list)
for d in dono:
    by[d.get("sessao")].append(d)

# sessoes que tiveram atividade nas ultimas 3h
ini = now - datetime.timedelta(hours=3)
ativas = {s: rs for s, rs in by.items() if max(r["_t"] for r in rs) >= ini}
print("sessoes dono com atividade na janela:", len(ativas))

for sid, rs in sorted(ativas.items(), key=lambda kv: min(r["_t"] for r in kv[1])):
    rs.sort(key=lambda x: x["_t"])
    amb = rs[0].get("ambiente") or {}
    print("\n" + "=" * 70)
    print("SESSAO", sid)
    print(" abriu(BRT) %s  -> ultima(BRT) %s   dur %.0fs   n=%d" % (
        brt(rs[0]["_t"]), brt(rs[-1]["_t"]), (rs[-1]["_t"] - rs[0]["_t"]).total_seconds(), len(rs)))
    print(" UA:", (rs[0].get("_ua") or "")[:80])
    print(" plat=%s tela=%s dpr=%s toque=%s idioma=%s ms_desde_abertura_ini=%s" % (
        amb.get("plataforma"), amb.get("tela"), amb.get("dpr"), amb.get("toque"), amb.get("idioma"), rs[0].get("ms_desde_abertura")))
    # gaps
    gaps = []
    prev = None
    for r in rs:
        if prev is not None:
            g = (r["_t"] - prev["_t"]).total_seconds()
            if g > 4:
                gaps.append((g, prev, r))
        prev = r
    if gaps:
        for g, p, r in gaps:
            print("  BURACO %.1fs  %s -> %s  (ms %s -> %s)" % (g, brt(p["_t"]), brt(r["_t"]), p.get("ms_desde_abertura"), r.get("ms_desde_abertura")))
    else:
        print("  buracos>4s: nenhum")
    # scripts
    scr = set(); glo = set()
    for r in rs:
        for ln in (r.get("linhas") or []):
            if "[scripts]" in ln: scr.add(ln.split("[scripts]",1)[1].strip())
            if "[globais]" in ln: glo.add(ln.split("[globais]",1)[1].strip())
    print("  scripts:", " || ".join(sorted(scr))[:200] if scr else "(abertura fora da janela do log lido)")
    print("  globais:", " || ".join(sorted(glo))[:200] if glo else "-")
    # ultimos 5 eventos
    evs = [(r["_t"], ln) for r in rs for ln in (r.get("linhas") or [])
           if any(k in ln for k in ("[click]", "[pointerdown]", "[touchend]", "[tela]", "[promise]", "[TRAVA]"))]
    print("  ultimos 5 eventos:")
    for t, ln in evs[-5:]:
        print("    %s %s" % (brt(t), ln[:150]))
    # erros
    errs = [(t, ln) for t, ln in [(x["_t"], y) for x in rs for y in (x.get("linhas") or [])]
            if "[promise]" in ln or "[erro" in ln or "[error" in ln]
    print("  erros JS:", len(errs), "| ultimos:", [l[:60] for _, l in errs[-2:]])
    print("  ULTIMO beat ms=%s  (heartbeat a cada 2s)" % rs[-1].get("ms_desde_abertura"))
