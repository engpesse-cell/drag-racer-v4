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

dono = [d for d in rows if "Macintosh" in (d.get("_ua") or "") or "iPhone" in (d.get("_ua") or "")]
by = collections.defaultdict(list)
for d in dono:
    by[d.get("sessao")].append(d)

alvos = ["smwkieeefjcc1m", "smwkop4xmjc0nu", "smwkoqkg001g94", "smwkprz3k9scly"]

for sid in alvos:
    rs = sorted(by.get(sid, []), key=lambda x: x["_t"])
    if not rs:
        print("SEM", sid); continue
    print("\n" + "#" * 80)
    print("SESSAO", sid, "n=", len(rs))
    print("1a:", rs[0]["_t"].isoformat(), "| ultima:", rs[-1]["_t"].isoformat(),
          "| dur %.0fs" % (rs[-1]["_t"] - rs[0]["_t"]).total_seconds())
    amb = rs[0].get("ambiente") or {}
    print("plataforma=%s tela=%s dpr=%s toque=%s idioma=%s" % (amb.get("plataforma"), amb.get("tela"), amb.get("dpr"), amb.get("toque"), amb.get("idioma")))
    print("tipo[0]=", rs[0].get("tipo"), "motivo=", rs[0].get("motivo"), "ms_desde_abertura=", rs[0].get("ms_desde_abertura"))
    # scripts/globais distinct
    vistos = set()
    for r in rs:
        for ln in (r.get("linhas") or []):
            if "[scripts]" in ln or "[globais]" in ln:
                if ln not in vistos:
                    vistos.add(ln)
                    print("   ", r["_t"].strftime("%H:%M:%S"), "|", ln[:250])
    if not vistos:
        print("   (nenhuma linha scripts/globais nesta sessao — abertura fora da janela?)")
    # build
    for r in rs:
        for ln in (r.get("linhas") or []):
            if "[build]" in ln:
                print("   BUILD reportado:", ln[:400]); break
        else:
            continue
        break
    # gaps
    print("   -- gaps >4s --")
    prev = None; ng = 0
    for r in rs:
        if prev is not None:
            g = (r["_t"] - prev["_t"]).total_seconds()
            if g > 4:
                ng += 1
                print("     %.1fs  %s -> %s  (ms %s -> %s)" % (g, prev["_t"].strftime("%H:%M:%S"), r["_t"].strftime("%H:%M:%S"), prev.get("ms_desde_abertura"), r.get("ms_desde_abertura")))
        prev = r
    if not ng:
        print("     nenhum")
    # gaps distribution
    gs = []
    prev = None
    for r in rs:
        if prev is not None:
            gs.append((r["_t"] - prev["_t"]).total_seconds())
        prev = r
    if gs:
        gs.sort()
        print("   gap min=%.1f med=%.1f max=%.1f" % (gs[0], gs[len(gs)//2], gs[-1]))
    # eventos
    evs = []
    for r in rs:
        for ln in (r.get("linhas") or []):
            if any(k in ln for k in ("[click]", "[pointerdown]", "[touchend]", "[tela]", "[promise]", "[erro", "[error", "[TRAVA]")):
                evs.append((r["_t"], ln))
    print("   total eventos:", len(evs))
    print("   -- ultimos 8 eventos (sem TRAVA) --")
    ev2 = [e for e in evs if "[TRAVA]" not in e[1]]
    for t, ln in ev2[-8:]:
        print("     ", t.strftime("%H:%M:%S"), "|", ln[:220])
    trav = [e for e in evs if "[TRAVA]" in e[1]]
    if trav:
        print("   TRAVA count:", len(trav), "| max:", max(trav, key=lambda x: int(''.join(c for c in x[1].split('de ')[-1] if c.isdigit()) or 0))[1][:80])
