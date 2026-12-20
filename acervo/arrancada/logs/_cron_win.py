import json, datetime, collections

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 23, 8, 0, tzinfo=datetime.timezone.utc)
CUT = NOW - datetime.timedelta(hours=3)

def srv(d):
    return datetime.datetime.fromisoformat(d['_servidor_quando'])

rows = []
for line in open(PATH):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    d['_t'] = srv(d)
    rows.append(d)

win = [d for d in rows if CUT <= d['_t'] <= NOW]
print('janela UTC:', CUT.strftime('%Y-%m-%d %H:%M'), '->', NOW.strftime('%H:%M'), '| rows na janela:', len(win))

def owner(d):
    ua = d.get('_ua', '')
    plat = (d.get('ambiente') or {}).get('plataforma', '')
    return ('Macintosh' in ua or 'iPhone' in ua), plat

print()
print('--- AGREGADO POR (UA bucket / plataforma) NA JANELA ---')
c = collections.Counter()
for d in win:
    hit, plat = owner(d)
    if not hit:
        continue
    c[plat or '??'] += 1
for k, v in c.most_common():
    print('  plataforma=%-14s rows=%d' % (k, v))

# genuine = plataforma MacIntel (real Safari/macOS), not Linux spoof
genuine = [d for d in win if owner(d)[0] and (d.get('ambiente') or {}).get('plataforma') == 'MacIntel']
print()
print('--- SESSOES GENUINAS (MacIntel) NA JANELA ---')
g = collections.OrderedDict()
for d in genuine:
    g.setdefault(d.get('sessao'), []).append(d)
print('sessoes:', len(g))
for sid, rs in g.items():
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    ambs = [d.get('ambiente') or {} for d in rs]
    print('  %-14s rows=%-4d %s -> %s  dur=%.1fs  url=%s' % (
        sid, len(rs), t0.strftime('%H:%M:%S'), t1.strftime('%H:%M:%S'),
        (t1 - t0).total_seconds(), ambs[-1].get('url')))
