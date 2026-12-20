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
vs = json.load(open('/root/arrancada/versoes.json'))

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

print(f"JANELA {b(ini)} -> {b(now)} BR | {len(rows)} sessoes do dono | agora {b(now)}\n")
tot = 0.0
for t0, t1, s, rs, ua in rows:
    dur = (t1 - t0).total_seconds(); tot += dur
    amb = rs[0].get('ambiente') or {}
    dev = 'Mac' if 'Macintosh' in ua else 'iPhone'
    alllines = []
    for r in rs: alllines += (r.get('linhas') or [])
    scr = next((l for l in alllines if '[scripts]' in l), None)
    glo = next((l for l in alllines if '[globais]' in l), None)
    last = rs[-1].get('linhas') or []
    gaps = []; prev = None
    for r in rs:
        t = ts(r)
        if prev and (t - prev).total_seconds() > 4:
            gaps.append(((prev - t0).total_seconds(), (t - t0).total_seconds(), (t - prev).total_seconds()))
        prev = t
    print(f"== {s} {dev} {amb.get('tela')} {b(t0)}->{b(t1)} BR {dur:.0f}s batidas={len(rs)}")
    print(f"   scripts: {scr.split('[scripts] ')[1] if scr else 'nao registrado'}")
    print(f"   globais: {glo.split('[globais] ')[1] if glo else 'nao registrado'}")
    print(f"   buracos>4s: {'; '.join(f'{g[2]:.0f}s (seg {g[0]:.0f}->{g[1]:.0f})' for g in gaps) if gaps else 'nenhum'}")
    caps = [l for l in last if '[tela]' in l or '[TRAVA]' in l or 'click' in l or 'pointerdown' in l or 'touchend' in l or 'erro' in l.lower()]
    print("   ultimos eventos:")
    for l in caps[-5:]:
        print("     " + l[:170])
    print()
print(f"TOTAL tempo do dono na janela: {tot/60:.1f} min")
