import json, datetime, collections, re, hashlib, os

F = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
BRT = datetime.timezone(datetime.timedelta(hours=-3))
agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)

sess = collections.OrderedDict()
for ln in open(F, encoding="utf-8", errors="replace"):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    q = d.get("_servidor_quando")
    if not q:
        continue
    ts = datetime.datetime.fromisoformat(q.replace("Z", "+00:00"))
    if ts < corte:
        continue
    ua = d.get("_ua") or ""
    if not (("Macintosh" in ua) or ("iPhone" in ua) or ("iPad" in ua)):
        continue
    sess.setdefault(d.get("sessao") or "sem-id", {"r": [], "ua": ua})["r"].append((ts, d))

print(f"{'sessao':16s} {'aparelho':4s} {'abre':8s} {'fecha':8s} {'dur_s':>5s} {'bat':>4s} {'gap>4':>5s} {'1o_gap_s':>8s} {'logN':>4s} {'maxNms':>7s} {'silencio_s':>10s}")
tot = []
for sid, s in sess.items():
    rows = sorted(s["r"], key=lambda x: x[0])
    t0, t1 = rows[0][0], rows[-1][0]
    gaps = []
    for i in range(1, len(rows)):
        g = (rows[i][0] - rows[i - 1][0]).total_seconds()
        if g > 4:
            gaps.append((round((t1 - rows[i - 1][0]).total_seconds(), 0), round(g, 1)))
    nl = {}
    for ts, d in rows:
        for l in d.get("linhas") or []:
            nl[l] = 1
    maxn = 0
    for l in nl:
        m = re.match(r"^\+(\d+)ms", l)
        if m:
            maxn = max(maxn, int(m.group(1)))
    lastms = [d.get("ms_desde_abertura") for ts, d in rows if isinstance(d.get("ms_desde_abertura"), (int, float))]
    lastms = max(lastms) if lastms else 0
    sil = (lastms - maxn) / 1000 if lastms else 0
    ap = "MAC" if "Macintosh" in s["ua"] else "iOS"
    print(f"{sid:16s} {ap:4s} {t0.astimezone(BRT).strftime('%H:%M:%S')} {t1.astimezone(BRT).strftime('%H:%M:%S')} "
          f"{(t1-t0).total_seconds():5.0f} {len(rows):4d} {len(gaps):5d} "
          f"{(gaps[0][0] if gaps else 0):8.0f} {len(nl):4d} {maxn:7d} {sil:10.0f}")
    tot.append((ap, t0, t1, sid, len(rows), len(gaps), lastms, maxn, s["ua"]))

print("\nUA completos:")
for ua in set(x[8] for x in tot):
    print(" -", ua)

print("\n=== BUILD versoes.json ===")
vers = json.load(open("/root/arrancada/versoes.json"))
print("gerado:", vers["gerado"])
rep = None
for ts, d in sess[[k for k, v in sess.items() if "Macintosh" in v["ua"]][0]]["r"]:
    for l in d.get("linhas") or []:
        if "[build]" in l and rep is None:
            rep = l
j = json.loads(rep[rep.index("{"):]) if rep else {}
print("reportado gerado:", j.get("gerado"))
ra, rb = vers["arquivos"], (j.get("arquivos") or {})
print("identico:", ra == rb, "| n arquivos:", len(ra), len(rb))

print("\n=== hash real dos arquivos em /root/arrancada ===")
for nome, h in ra.items():
    p = os.path.join("/root/arrancada", nome)
    if os.path.exists(p):
        real = hashlib.sha256(open(p, "rb").read()).hexdigest()[:8]
        print(f"{'OK ' if real == h else 'DIFF'} {nome:22s} versoes={h} real={real}")
    else:
        print(f"NAO_EXISTE {nome:22s} versoes={h}")
