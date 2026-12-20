import json, datetime, collections, os

LOG = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
AHORA = datetime.datetime.now(datetime.timezone.utc)
INI = AHORA - datetime.timedelta(hours=3)

rows = []
with open(LOG) as f:
    for line in f:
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
        try:
            t = datetime.datetime.fromisoformat(s)
        except Exception:
            continue
        d["_t"] = t
        rows.append(d)

print("TOTAL linhas:", len(rows))
print("janela:", INI.isoformat(), "->", AHORA.isoformat())

# UA distribution in window
ua_count = collections.Counter()
for d in rows:
    if d["_t"] >= INI:
        ua_count[d.get("_ua", "")] += 1
print("\n--- UA na janela ---")
for ua, c in ua_count.most_common():
    print(c, "|", ua[:110])

dono = [d for d in rows if d["_t"] >= INI and ("Macintosh" in (d.get("_ua") or "") or "iPhone" in (d.get("_ua") or ""))]
print("\nlinhas dono na janela:", len(dono))

por_sessao = collections.defaultdict(list)
for d in dono:
    por_sessao[d.get("sessao")].append(d)

print("sessoes dono:", len(por_sessao))
for sid, rs in sorted(por_sessao.items(), key=lambda kv: kv[1][0]["_t"]):
    rs.sort(key=lambda x: x["_t"])
    print("\n" + "=" * 78)
    print("SESSAO", sid, "| n=", len(rs), "| primeira", rs[0]["_t"].isoformat(), "| ultima", rs[-1]["_t"].isoformat(),
          "| dur=%.0fs" % (rs[-1]["_t"] - rs[0]["_t"]).total_seconds())
    print("UA:", rs[0].get("_ua"))
    tipos = collections.Counter(r.get("tipo") for r in rs)
    print("tipos:", dict(tipos))
    # abertura ambiente
    for r in rs:
        if r.get("tipo") in ("abertura-principal", "abertura"):
            print("ABERTURA ambiente:", json.dumps(r.get("ambiente"), ensure_ascii=False)[:600])
            break
    # buracos
    print("-- buracos >4s --")
    prev = None
    n_bur = 0
    for r in rs:
        if prev is not None:
            gap = (r["_t"] - prev["_t"]).total_seconds()
            if gap > 4:
                n_bur += 1
                print("  BURACO %.1fs entre %s e %s (ms_desde_abertura %s -> %s) motivo_ant=%s motivo=%s" % (
                    gap, prev["_t"].strftime("%H:%M:%S"), r["_t"].strftime("%H:%M:%S"),
                    prev.get("ms_desde_abertura"), r.get("ms_desde_abertura"),
                    prev.get("motivo"), r.get("motivo")))
        prev = r
    if n_bur == 0:
        print("  nenhum")
    # scripts e globais
    print("-- scripts/globais --")
    for r in rs:
        for ln in (r.get("linhas") or []):
            if "[scripts]" in ln or "[globais]" in ln:
                print("  ", r["_t"].strftime("%H:%M:%S"), "|", ln[:400])
    # eventos
    evs = []
    for r in rs:
        for ln in (r.get("linhas") or []):
            if any(k in ln for k in ("[click]", "[pointerdown]", "[touch", "[tela]", "[muda-tela]", "[promise]", "[error", "[erro")):
                evs.append((r["_t"], ln))
    print("-- ultimos 5 eventos --")
    for t, ln in evs[-5:]:
        print("  ", t.strftime("%H:%M:%S"), "|", ln[:300])
    print("total eventos:", len(evs))
    # ultima linha completa
    print("-- ULTIMA batida (linhas cruas) --")
    for ln in (rs[-1].get("linhas") or [])[-6:]:
        print("   *", ln[:300])
    print("-- PRIMEIRA batida linhas cruas --")
    for ln in (rs[0].get("linhas") or [])[:8]:
        print("   *", ln[:300])
