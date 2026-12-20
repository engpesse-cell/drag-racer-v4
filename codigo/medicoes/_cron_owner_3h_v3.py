import json, re, datetime as dt, sys

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
recs = [json.loads(l) for l in open(LOG) if l.strip()]
own = [r for r in recs if 'Macintosh' in r['_ua'] or 'iPhone' in r['_ua']]

now = dt.datetime.now(dt.timezone.utc)
cut = now - dt.timedelta(hours=3)

g = {}
for r in own:
    g.setdefault(r['sessao'], []).append(r)

out = []
for s, rs in g.items():
    ts = [dt.datetime.fromisoformat(r['_servidor_quando']) for r in rs]
    if ts[-1] < cut:
        continue
    # union of lines across batidas preserving chronological order
    lines = []
    seen = set()
    for r in sorted(rs, key=lambda x: x['_servidor_quando']):
        for l in r.get('linhas', []):
            if l not in seen:
                seen.add(l)
                lines.append(l)
    def ms(l):
        m = re.match(r'\+(\d+)ms', l)
        return int(m.group(1)) if m else -1
    lines.sort(key=lambda l: (ms(l), l))
    dur = int((ts[-1] - ts[0]).total_seconds())
    gaps = []
    for a, b in zip(ts, ts[1:]):
        d = (b - a).total_seconds()
        if d > 4:
            gaps.append((int((a - ts[0]).total_seconds()), round(d, 1)))
    scripts = [l for l in lines if '[scripts]' in l]
    globais = [l for l in lines if '[globais]' in l]
    build = [l for l in lines if '[build]' in l]
    init = [l for l in lines if '[init]' in l]
    errs = [l for l in lines if '[erro]' in l or '[promise]' in l]
    travas = [(ms(l) // 1000, int(re.search(r'de (\d+)ms', l).group(1))) for l in lines if '[TRAVA]' in l]
    ev = [l for l in lines if re.search(r'\[(click|touchend|pointerdown|pointerup|tela|keydown)\]', l)]
    a = rs[0].get('ambiente', {})
    out.append(dict(sessao=s, dev='iPhone' if 'iPhone' in rs[0]['_ua'] else 'Mac',
                    ua=rs[0]['_ua'], ini=ts[0], fim=ts[-1], dur=dur, n=len(rs),
                    gaps=gaps, scripts=scripts, globais=globais, build=build,
                    init=init, errs=errs[-4:], travas=travas, ev=ev,
                    amb=a, ms_final=max((r.get('ms_desde_abertura', 0) for r in rs))))

out.sort(key=lambda d: d['ini'])
print('AGORA UTC', now.strftime('%H:%M:%S'), '| corte', cut.strftime('%H:%M:%S'), '| sessoes dono na janela:', len(out))
for d in out:
    print('=' * 100)
    print(f"{d['sessao']} {d['dev']} {d['ini'].strftime('%H:%M:%S')}->{d['fim'].strftime('%H:%M:%S')} dur={d['dur']}s batidas={d['n']} ms_final={d['ms_final']}")
    print('  tela', d['amb'].get('tela'), 'janela', d['amb'].get('janela'), 'toque', d['amb'].get('toque'), 'url', d['amb'].get('url'))
    print('  GAPS>4s:', d['gaps'] if d['gaps'] else 'nenhum')
    for l in d['scripts'][:2]:
        print('  SC:', l[:300])
    for l in d['globais'][:3]:
        print('  GL:', l[:300])
    for l in d['build'][:2]:
        print('  BD:', l[:400])
    for l in d['init'][:4]:
        print('  IN:', l[:300])
    print('  TRAVAS(seg,total ms):', d['travas'][:8], '...' if len(d['travas']) > 8 else '', 'total', len(d['travas']))
    for l in d['errs']:
        print('  ER:', l[:250])
    print('  ULTIMOS EVENTOS:')
    for l in d['ev'][-5:]:
        print('   ', l[:220])
