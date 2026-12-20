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

def hdt(t):
    return t.astimezone(BR).strftime('%H:%M:%S')

for sid, rs in ses.items():
    rs.sort(key=lambda r: r['_t'])
    t0 = rs[0]['_t']
    beats = [r for r in rs if r.get('tipo') == 'batida' and r.get('ms_desde_abertura')]
    last_beats_s = beats[-1]['ms_desde_abertura'] / 1000.0
    evs, scripts, globais, erros = {}, collections.OrderedDict(), collections.OrderedDict(), []
    for r in rs:
        for l in (r.get('linhas') or []):
            o = off(l)
            if o is None:
                continue
            if '[scripts]' in l:
                scripts.setdefault(l, o)
            elif '[globais]' in l:
                globais.setdefault(l, o)
            elif '[erro]' in l:
                erros.append((o, l))
            elif '[init]' in l or '[tempo]' in l or '[build]' in l:
                continue
            else:
                evs[o] = l
    gaps = []
    for i in range(1, len(beats)):
        g = (beats[i]['_t'] - beats[i-1]['_t']).total_seconds()
        if g > 4:
            gaps.append((beats[i-1]['ms_desde_abertura']/1000.0,
                         beats[i]['ms_desde_abertura']/1000.0, g))

    print('=' * 76)
    print('%s | abre %s | ultima batida %s (%.1fs) | dur %.1fs | %dx%d dpr%d' % (
        sid, hdt(t0), hdt(rs[-1]['_t']), last_beats_s,
        (rs[-1]['_t'] - t0).total_seconds(),
        *(lambda a: (int(a.get('tela', '0x0').split('x')[0]), int(a.get('tela', '0x0').split('x')[1]), a.get('dpr', 0)))(rs[0].get('ambiente') or {})))
    if evs:
        ok = sorted(evs)
        print('  ultimo evento: +%.1fs = %s' % (ok[-1]/1000.0, hdt(t0 + dt.timedelta(seconds=ok[-1]/1000.0))))
        print('  -> %s' % evs[ok[-1]][:150])
        print('  silencio final: %.1fs (ultimo evento -> ultima batida)' % (last_beats_s - ok[-1]/1000.0))
    print('  gaps>4s: %s' % (['%.1fs@%.1fs' % (g[2], g[1]) for g in gaps] or 'nenhum'))
    for l, o in scripts.items():
        print('  [scripts] @%.0fms: %s' % (o, l.split('] ',1)[1]))
    for l, o in globais.items():
        print('  [globais] @%.0fms: %s' % (o, l.split('] ',1)[1]))
    if erros:
        print('  [erro]: %d ocorrencias, primeiro @%.0fms: %s' % (len(erros), erros[0][0], erros[0][1][:80]))
