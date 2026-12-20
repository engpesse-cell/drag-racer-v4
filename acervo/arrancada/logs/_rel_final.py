import json, datetime as dt, re, collections

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
BR = dt.timezone(dt.timedelta(hours=-3))

def parse(ts):
    return dt.datetime.fromisoformat(ts.replace('Z', '+00:00'))

def off(l):
    m = re.match(r'\+(\d+)ms', l or '')
    return int(m.group(1)) if m else None

ses = collections.OrderedDict()
for ln in open(LOG, encoding='utf-8', errors='replace'):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    ua = d.get('_ua') or (d.get('ambiente') or {}).get('ua') or ''
    if 'Macintosh' not in ua and 'iPhone' not in ua:
        continue
    sid = d.get('sessao')
    if sid in (None, 'sem-id'):
        continue
    d['_t'] = parse(d['_servidor_quando'])
    ses.setdefault(sid, []).append(d)

def h(t):
    return t.astimezone(BR).strftime('%H:%M:%S')

for sid, rs in ses.items():
    rs.sort(key=lambda r: r['_t'])
    amb = rs[0].get('ambiente') or {}
    beats = [r for r in rs if r.get('tipo') == 'batida' and r.get('ms_desde_abertura')]
    evs = {}
    for r in rs:
        for l in (r.get('linhas') or []):
            o = off(l)
            if o is None:
                continue
            if l.startswith('+%dms' % o):
                pass
            evs[(o, l)] = r['_t']
    evs = sorted(evs.items(), key=lambda kv: kv[0][0])
    gaps = []
    for i in range(1, len(beats)):
        g = (beats[i]['_t'] - beats[i-1]['_t']).total_seconds()
        if g > 4:
            gaps.append((beats[i-1]['ms_desde_abertura'], beats[i]['ms_desde_abertura'], g))
    print('=' * 78)
    print('SID', sid, '|', h(rs[0]['_t']), '->', h(rs[-1]['_t']),
          '| dur %.1fs' % ((rs[-1]['_t'] - rs[0]['_t']).total_seconds()),
          '| beats', len(beats), '| tela', amb.get('tela'), '| dpr', amb.get('dpr'))
    print('  ultima batida ms=', beats[-1]['ms_desde_abertura'] if beats else None)
    if evs:
        ult = evs[-1]
        print('  ULTIMO EVENTO  ms=%d (%s) | %s' % (ult[0][0], h(ult[1]), ult[0][1][:170]))
        print('  silencio evento->ultima batida: %.1fs' % (
            ((beats[-1]['ms_desde_abertura'] - ult[0][0]) / 1000.0) if beats else -1))
        print('  3 ultimos:')
        for (o, l), t in evs[-3:]:
            print('     %6.1fs %s %s' % (o/1000.0, h(t), l[:130]))
    else:
        print('  ULTIMO EVENTO: nenhum')
    print('  gaps>4s:', len(gaps))
    for g in gaps:
        print('     %.1fs (%.1fs -> %.1fs)' % (g[2], g[0]/1000.0, g[1]/1000.0))
    # build
    bd = None
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[build]' in l:
                bd = l.split('[build] ', 1)[1]
                break
        if bd:
            break
    print('  build reportado:', bd)
