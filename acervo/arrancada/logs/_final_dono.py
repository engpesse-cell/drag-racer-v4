import json, re, datetime
from collections import defaultdict

sess = defaultdict(list)
with open('/root/arrancada/logs/acessos-2026-11-17.jsonl') as f:
    for l in f:
        if 'Macintosh' not in l and 'iPhone' not in l:
            continue
        try:
            d = json.loads(l)
        except Exception:
            continue
        a = d.get('ambiente') or {}
        ua = a.get('ua') or d.get('_ua') or ''
        if 'Macintosh' not in ua and 'iPhone' not in ua:
            continue
        ts = d.get('_servidor_quando')
        if not ts:
            continue
        t = datetime.datetime.fromisoformat(ts.replace('Z', '+00:00')).replace(tzinfo=None) + datetime.timedelta(hours=1)
        sess[d.get('sessao')].append((t, d))

CUT = datetime.datetime(2026, 11, 17, 12, 19, 49)
rows = []
for s, v in sess.items():
    v.sort(key=lambda x: x[0])
    if v[-1][0] < CUT:
        continue
    rows.append((v[0][0], s, v))
rows.sort()

def ev(linhas):
    out = []
    for ln in linhas:
        m = re.match(r'\+(\d+)ms (.*)', ln)
        if m:
            out.append((int(m.group(1)), m.group(2)))
    return out

for first, s, v in rows:
    last = v[-1][1]
    a = last.get('ambiente') or {}
    ua = a.get('ua', '')
    dev = 'iPhone' if 'iPhone' in ua else 'Mac'
    L = last.get('linhas') or []
    prev = None
    gaps = []
    for t, d in v:
        ms = d.get('ms_desde_abertura')
        if prev is not None and ms is not None and (ms - prev) / 1000.0 > 4:
            gaps.append(((ms - prev) / 1000.0, prev, ms))
        if ms is not None:
            prev = ms
    gaps.sort(reverse=True)
    scripts = [x for x in L if '[scripts]' in x]
    glob = [x for x in L if '[globais]' in x]
    e = ev(L)
    noT = [x for x in e if not x[1].startswith('[TRAVA]')]
    tr = [int(x) for ln in L for x in re.findall(r'tarefa longa de (\d+)ms', ln)]
    falhou = sum(1 for ln in L if "find variable: falhou" in ln)
    print('#' * 100)
    print('%s | %s | tela %s | %d batidas' % (s, dev, a.get('tela'), len(v)))
    print('  relogio: %s -> %s | ms_ini=%s ms_fim=%s | dur_abertura=%.0fs' % (
        first.strftime('%H:%M:%S'), v[-1][0].strftime('%H:%M:%S'),
        v[0][1].get('ms_desde_abertura'), last.get('ms_desde_abertura'),
        (last.get('ms_desde_abertura') or 0) / 1000.0))
    print('  buracos>4s: n=%d | top5 (gap_s, de_ms, para_ms): %s' % (
        len(gaps), [(round(g), a1, b1) for g, a1, b1 in gaps[:5]]))
    print('  [scripts]:', scripts[:1])
    print('  [globais]:', glob[:1])
    print('  TRAVA: n=%d max_ms=%d soma_ms=%d | falhou=%d' % (len(tr), max(tr) if tr else 0, sum(tr), falhou))
    print('  ultimos 6 eventos (sem TRAVA):')
    for ms, txt in noT[-6:]:
        print('    %6dms %s' % (ms, txt[:135]))
