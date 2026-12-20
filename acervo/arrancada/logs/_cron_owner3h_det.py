import json, datetime, collections, re

F = "/root/arrancada/logs/acessos-2026-11-17.jsonl"
agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)
BRT = datetime.timezone(datetime.timedelta(hours=-3))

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
    dono = ("Macintosh" in ua) or ("iPhone" in ua) or ("iPad" in ua)
    if not dono:
        continue
    sid = d.get("sessao") or "sem-id"
    e = sess.setdefault(sid, {"rows": [], "ua": ua, "amb": d.get("ambiente") or {}})
    e["rows"].append((ts, d))

def ms(l):
    m = re.match(r"^\+(\d+)ms\s?(.*)$", l)
    if m:
        return int(m.group(1)), m.group(2)
    return None, l

out = []
for sid, e in sess.items():
    rows = sorted(e["rows"], key=lambda x: x[0])
    t0, t1 = rows[0][0], rows[-1][0]
    dur = (t1 - t0).total_seconds()
    gaps = []
    for i in range(1, len(rows)):
        g = (rows[i][0] - rows[i - 1][0]).total_seconds()
        if g > 4:
            gaps.append((round((rows[i - 1][0] - t0).total_seconds(), 1), round(g, 1)))
    lines = []
    for ts, d in rows:
        for l in d.get("linhas") or []:
            lines.append((ts, l))
    seen = set()
    uniq = []
    for ts, l in lines:
        if l in seen:
            continue
        seen.add(l)
        uniq.append((ts, l))
    scr = [l for _, l in uniq if "[scripts]" in l]
    glo = [l for _, l in uniq if "[globais]" in l]
    bld = [l for _, l in uniq if "[build]" in l]
    ev = [(ts, l) for ts, l in uniq if ("[TRAVA]" not in l and "[batida]" not in l and "[init]" not in l)]
    out.append(dict(sid=sid, ua=e["ua"], t0=t0, t1=t1, dur=dur, gaps=gaps, n=len(rows),
                    scr=scr, glo=glo, bld=bld, ev=ev, amb=e["amb"], total_lines=len(uniq)))

for s in sorted(out, key=lambda x: x["t0"]):
    a = s["t0"].astimezone(BRT)
    b = s["t1"].astimezone(BRT)
    print("=" * 100)
    print(f"{s['sid']} {'MAC' if 'Macintosh' in s['ua'] else 'iOS'}  {a.strftime('%H:%M:%S')}->{b.strftime('%H:%M:%S')} BRT  dur={s['dur']:.0f}s batidas={s['n']} gaps={len(s['gaps'])}")
    if s["gaps"]:
        print("   gaps(seg,duracao):", s["gaps"][:12])
    for l in s["scr"][:2]:
        print("   ", l[:200])
    for l in s["glo"][:2]:
        print("   ", l[:200])
    if s["bld"]:
        print("    BUILD:", s["bld"][-1][:120])
    for ts, l in s["ev"][-6:]:
        print("   ev", ts.astimezone(BRT).strftime("%H:%M:%S"), l[:160])
