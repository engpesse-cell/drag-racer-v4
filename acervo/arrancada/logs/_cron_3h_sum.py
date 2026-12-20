import json, re
from datetime import datetime, timezone, timedelta
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
now = datetime.now(timezone.utc)
CUT = now - timedelta(hours=3)
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

sel = []
for s, rs in by.items():
    if s == 'sem-id':
        continue
    rs.sort(key=lambda x: x['_t'])
    if rs[-1]['_t'] >= CUT:
        sel.append((s, rs))
sel.sort(key=lambda x: x[1][0]['_t'])

for s, rs in sel:
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    bats = [x for x in rs if x.get('tipo') == 'batida']
    gaps = []
    for i in range(1, len(bats)):
        dt = (bats[i]['_t'] - bats[i-1]['_t']).total_seconds()
        if dt > 4:
            gaps.append((round((bats[i]['_t'] - t0).total_seconds()), round(dt, 1)))
    big = [g for g in gaps if g[1] >= 20]
    allv = []
    for r in rs:
        allv += (r.get('linhas') or [])
    travas = [l for l in allv if '[TRAVA]' in l]
    errs = [l for l in allv if ('console.error' in l or 'erro' in l.lower() or 'falhou' in l.lower())]
    ua = rs[0].get('_ua') or ''
    dev = 'iPhone' if 'iPhone' in ua else 'Mac'
    print(f"### {s} [{dev}] {t0.strftime('%H:%M:%S')}->{t1.strftime('%H:%M:%S')} UTC dur={int((t1-t0).total_seconds())}s batidas={len(bats)} gaps>4s={len(gaps)} gaps>=20s={len(big)} TRAVA={len(travas)} errs={len(errs)}")
    if gaps:
        print("   gaps(s do inicio, duracao):", gaps[:14], ('...' if len(gaps) > 14 else ''))
        if big:
            print("   gaps>=20s:", big)
    # ultimo evento distinto
    lastl = allv[-6:]
    for l in lastl:
        print("   L|", l[:190])
    print()
