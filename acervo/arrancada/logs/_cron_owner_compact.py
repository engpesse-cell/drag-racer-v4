import json, glob, datetime as dt, collections, re

sess = collections.OrderedDict()
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln: continue
        try: r = json.loads(ln)
        except Exception: continue
        sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

def ts(r):
    q = r.get('_servidor_quando')
    return dt.datetime.fromisoformat(q).astimezone(dt.timezone.utc) if q else None
now = dt.datetime.now(dt.timezone.utc); ini = now - dt.timedelta(hours=3)
BR = dt.timezone(dt.timedelta(hours=-3))
def b(t): return t.astimezone(BR).strftime('%H:%M:%S')

def curto(l):
    m = re.match(r'\+(\d+)ms \[(\w+\.?\w*)\] (.*)', l)
    if not m: return l[:60]
    ms, typ, rest = m.groups()
    alvo = re.search(r'alvo=([^|]{0,45})', rest)
    return f"{int(ms)/1000:.0f}s {typ}" + (f" em {alvo.group(1).strip()[:45]}" if alvo else (f" {rest[:45]}" if not alvo else ""))

rows = []
for s, rs in sess.items():
    rs = [r for r in rs if ts(r)]
    if not rs: continue
    rs.sort(key=lambda r: (ts(r), r.get('ms_desde_abertura') or 0))
    ua = (rs[0].get('ambiente') or {}).get('ua') or rs[0].get('_ua') or ''
    if not any(k in ua for k in ('Macintosh', 'iPhone')): continue
    if ts(rs[-1]) < ini: continue
    rows.append((ts(rs[0]), ts(rs[-1]), s, rs, ua))
rows.sort()
for t0, t1, s, rs, ua in rows:
    dur = (t1 - t0).total_seconds()
    dev = 'Mac' if 'Macintosh' in ua else 'iPhone'
    gaps = []; prev = None
    for r in rs:
        t = ts(r)
        if prev and (t - prev).total_seconds() > 4:
            gaps.append(((prev - t0).total_seconds(), (t - prev).total_seconds()))
        prev = t
    last = rs[-1].get('linhas') or []
    evs = [l for l in last if re.match(r'\+\d+ms \[(click|pointerdown|touchend|tela|TRAVA|erro|promise|pointerup)\]', l)]
    print(f"{s} {dev} {b(t0)}-{b(t1)} {dur:.0f}s b={len(rs)} buracos={[(round(g[0]),round(g[1])) for g in gaps]}")
    for e in evs[-5:]:
        print("    ", curto(e))
