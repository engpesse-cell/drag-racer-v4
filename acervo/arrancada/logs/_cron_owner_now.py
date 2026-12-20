import json, glob, sys
from datetime import datetime, timezone, timedelta

CUT = datetime.now(timezone.utc) - timedelta(hours=3)
files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
rows = []
for f in files:
    with open(f, encoding='utf-8') as fh:
        for ln, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            ua = d.get('_ua') or ''
            amb = d.get('ambiente') or {}
            ua2 = amb.get('ua') or ''
            owner = ('Macintosh' in ua or 'iPhone' in ua or 'Macintosh' in ua2 or 'iPhone' in ua2)
            if not owner:
                continue
            ts = d.get('_servidor_quando')
            try:
                t = datetime.fromisoformat(ts.replace('Z', '+00:00'))
            except Exception:
                continue
            if t < CUT:
                continue
            d['_t'] = t
            d['_file'] = f
            d['_ln'] = ln
            rows.append(d)

print("owner rows last3h:", len(rows), "cut:", CUT.isoformat())
sess = {}
for d in rows:
    sess.setdefault(d.get('sessao') or 'sem-id', []).append(d)

for sid, evs in sorted(sess.items(), key=lambda kv: kv[1][0]['_t']):
    evs.sort(key=lambda x: x['_t'])
    first, last = evs[0], evs[-1]
    dur = (last['_t'] - first['_t']).total_seconds()
    ua = first.get('ambiente', {}).get('ua') or first.get('_ua')
    print("\n=== SESSAO", sid, "| batidas:", len(evs))
    print("UA:", ua[:90])
    print("abertura:", first['_t'].isoformat(), "->", last['_t'].isoformat(), f"dur={dur:.0f}s")
    gaps = []
    for a, b in zip(evs, evs[1:]):
        g = (b['_t'] - a['_t']).total_seconds()
        if g > 4:
            gaps.append((a['_t'].strftime('%H:%M:%S'), b['_t'].strftime('%H:%M:%S'), round(g, 1),
                         b.get('ms_desde_abertura')))
    print("gaps>4s:", gaps if gaps else "nenhum")
    # scripts / globais lines
    seen = set()
    for d in evs:
        for l in (d.get('linhas') or []):
            if l.startswith('[scripts]') or l.startswith('[globais]') or l.startswith('[build') or l.startswith('[versao'):
                if l not in seen:
                    seen.add(l)
                    print("  ", l[:400])
    print("motivo 1a:", first.get('motivo'), "| ultimo motivo:", last.get('motivo'), "| enviados:", last.get('enviados'), "| ms_ultimo:", last.get('ms_desde_abertura'))
    # last 5 events by ms across session (collect unique lines w/ timestamps)
    allev = []
    for d in evs:
        for l in (d.get('linhas') or []):
            allev.append((d['_t'], l))
    for t, l in allev[-5:]:
        print("   last:", t.strftime('%H:%M:%S'), l[:200])
