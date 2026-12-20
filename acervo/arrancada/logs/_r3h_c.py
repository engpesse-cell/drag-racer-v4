import json, datetime, collections, re

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
NOW = datetime.datetime(2026, 11, 17, 16, 33, 0, tzinfo=datetime.timezone.utc)
CUT = NOW - datetime.timedelta(hours=3)
BR = datetime.timedelta(hours=-3)

rows = []
for line in open(P, errors='replace'):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    sq = d.get('_servidor_quando')
    if not sq:
        continue
    try:
        d['_t'] = datetime.datetime.fromisoformat(sq.replace('Z', '+00:00'))
    except Exception:
        continue
    rows.append(d)

def ua_of(d):
    return (d.get('_ua') or '') or ((d.get('ambiente') or {}).get('ua') or '')

owner = [d for d in rows if ('Macintosh' in ua_of(d) or 'iPhone' in ua_of(d))]
by = collections.defaultdict(list)
for d in owner:
    by[d.get('sessao', '?')].append(d)

def fam(u):
    if 'iPhone' in u:
        return 'iPhone'
    if 'Version/18.5' in u:
        return 'MacSafari18.5'
    if 'Version/27.2' in u:
        return 'MacSafari27.2'
    return 'Mac?'

for s, v in sorted(by.items(), key=lambda kv: kv[1][0]['_t']):
    v.sort(key=lambda x: (x['_t'], x.get('_ln', 0)))
    if v[-1]['_t'] < CUT or s == 'sem-id':
        continue
    u = ua_of(v[0]); amb = v[0].get('ambiente') or {}
    t0, t1 = v[0]['_t'], v[-1]['_t']
    dur = (t1 - t0).total_seconds()
    gaps = []
    for a, b in zip(v, v[1:]):
        g = (b['_t'] - a['_t']).total_seconds()
        gaps.append((g, a, b, b.get('ms_desde_abertura')))
    big = [x for x in gaps if x[0] > 4.0]
    mx = max(gaps, key=lambda x: x[0]) if gaps else (0, None, None, None)
    lastgap = gaps[-1][0] if gaps else 0
    L = v[-1].get('linhas') or []
    travas = [x for x in L if '[TRAVA]' in x]
    ev = [x for x in L if not any(k in x for k in ('[build]', '[init]', '[scripts]', '[globais]', '[tempo]', '[TRAVA]'))]
    print('#' * 90)
    print(f'{s} | {fam(u)} | tela={amb.get("tela")} | idioma={amb.get("idioma")} | batidas={len(v)}')
    print(f'  BR {t0.astimezone(datetime.timezone(BR)).strftime("%H:%M:%S")} -> {t1.astimezone(datetime.timezone(BR)).strftime("%H:%M:%S")}  dur={dur:.0f}s  cliente_ms={v[-1].get("ms_desde_abertura")}  enviados={v[-1].get("enviados")}')
    print(f'  gaps>4s: {len(big)} | gap max={mx[0]:.1f}s (->ms {mx[3]}, BR {(mx[2]["_t"].astimezone(datetime.timezone(BR)).strftime("%H:%M:%S") if mx[2] else "-")}) | gap antes de morrer={lastgap:.1f}s')
    if big:
        print('   primeiros 6 gaps:', ', '.join(f'{g:.0f}s@{(b["ms_desde_abertura"] or 0)/1000:.0f}s' for g, a, b, m in big[:6]))
    def _ms(x):
        m = re.search(r' de (\d+)ms', x)
        return int(m.group(1)) if m else 0
    print('  TRAVA longtask: %d (maior: %s)' % (len(travas), (_ms and (max(travas, key=_ms)[:70] if travas else '-'))))
    print(f'  eventos(nao-batida)={len(ev)} | buffer_final={len(L)} linhas')
    print('  ULTIMOS 5 EVENTOS:')
    for x in (ev[-5:] + (['<só TRAVA>'] if not ev and travas else [])):
        print('     ', x[:190])
    if ev:
        off = (v[-1].get('ms_desde_abertura') or 0)
        last_ev_ms = int(re.search(r'\+(\d+)ms', ev[-1]).group(1)) if re.search(r'\+(\d+)ms', ev[-1]) else 0
        print(f'  ULTIMO EVENTO em +{last_ev_ms/1000:.1f}s ; morreu em +{off/1000:.1f}s => ocioso {(off-last_ev_ms)/1000:.0f}s antes de morrer')
    print(f'  ultima linha do buffer: {L[-1][:160] if L else "vazio"}')
