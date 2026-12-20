import json, datetime, collections, re

F = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
INI = datetime.datetime(2026, 11, 17, 11, 38, tzinfo=datetime.timezone.utc)

def ts(s): return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))

sess = collections.OrderedDict()
for l in open(F):
    l = l.strip()
    if not l: continue
    try: d = json.loads(l)
    except: continue
    if '_servidor_quando' not in d: continue
    sess.setdefault(d.get('sessao', '?'), []).append(d)

def uniq(linhas):
    vistos = set(); out = []
    for l in linhas:
        m = re.match(r'\+(\d+)ms (.*)', l)
        k = (int(m.group(1)), m.group(2)) if m else (0, l)
        if k in vistos: continue
        vistos.add(k); out.append(k)
    out.sort()
    return out

for sid, lst in sess.items():
    ua = lst[0].get('_ua', '')
    if not ('Macintosh' in ua or 'iPhone' in ua): continue
    t0 = ts(lst[0]['_servidor_quando']); t1 = ts(lst[-1]['_servidor_quando'])
    if t1 < INI: continue
    ap = 'iPhone' if 'iPhone' in ua else 'Mac'
    amb = lst[0].get('ambiente') or {}
    print('=' * 70)
    print('%s | %s | %s -> %s UTC | dur=%.0fs | %d batidas | tela=%s | ip=%s' % (
        sid, ap, t0.strftime('%H:%M:%S'), t1.strftime('%H:%M:%S'),
        (t1 - t0).total_seconds(), len(lst), amb.get('tela'), lst[0].get('_ip')))
    tms = [ts(d['_servidor_quando']) for d in lst]
    gaps = [(tms[i-1], tms[i], (tms[i]-tms[i-1]).total_seconds()) for i in range(1, len(tms))
            if (tms[i]-tms[i-1]).total_seconds() > 4]
    if gaps:
        print('  buracos>4s: %d | maior=%.1fs @ %s | 1o=%s->%s (%.1fs) | ultimo=%s->%s (%.1fs)' % (
            len(gaps), max(g[2] for g in gaps), max(gaps, key=lambda g: g[2])[0].strftime('%H:%M:%S'),
            gaps[0][0].strftime('%H:%M:%S'), gaps[0][1].strftime('%H:%M:%S'), gaps[0][2],
            gaps[-1][0].strftime('%H:%M:%S'), gaps[-1][1].strftime('%H:%M:%S'), gaps[-1][2]))
        padrao = collections.Counter(round(g[2]) for g in gaps)
        print('  cadencia dos buracos: %s' % dict(sorted(padrao.items())[:10]))
    else:
        print('  buracos>4s: 0')
    u = uniq(lst[-1].get('linhas') or [])
    for rot in ('[scripts]', '[globais]'):
        achou = [l for ms, l in u if rot in l]
        print('  %s %s' % (rot, (achou[-1][:150] if achou else 'NAO REGISTRADO')))
    b = [l for ms, l in u if '[build]' in l]
    if b:
        m = re.search(r'\[build\] (\{.*\})', b[0])
        print('  [build] gerado=%s' % json.loads(m.group(1)).get('gerado'))
    ev = [(ms, l) for ms, l in u if any(x in l for x in ('[pointerdown]', '[click]', '[tela]', '[touchend]'))]
    print('  ultimos 5 eventos (de %d):' % len(ev))
    for ms, l in ev[-5:]:
        print('     +%dms %s' % (ms, l.split(' | ')[0][:120]))
    erros = collections.Counter(l.split(' | ')[0][:90] for ms, l in u if '[promise]' in l or '[erro]' in l)
    if erros:
        print('  erros unicos (%d):' % len(erros))
        for e, n in list(erros.items())[:6]:
            print('     x%-3d %s' % (n, e))
    tr = []
    for ms, l in u:
        m = re.search(r'tarefa longa de (\d+)ms', l)
        if m: tr.append((int(m.group(1)), ms, l.split(' | ')[0]))
    if tr:
        tr.sort(reverse=True)
        print('  TRAVA long tasks: %d | maior=%dms @ +%dms' % (len(tr), tr[0][0], tr[0][1]))
    print('  ultima linha do buffer: %s' % (u[-1][1].split(' | ')[0][:120] if u else '-'))
    print('  ms_desde_abertura na ultima batida: %s' % lst[-1].get('ms_desde_abertura'))
    # contexto do erro falhou
    for i, (ms, l) in enumerate(u):
        if 'falhou' in l and 'promise' in l:
            print('  contexto erro:')
            for ms2, l2 in u[max(0, i-3):i+2]:
                print('     +%dms %s' % (ms2, l2.split(' | ')[0][:110]))
            break
