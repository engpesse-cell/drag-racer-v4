import json, datetime as dt, re, collections

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
now = dt.datetime.now(dt.timezone.utc)
janela = now - dt.timedelta(hours=3)
BRT = dt.timezone(dt.timedelta(hours=-3))
LR = re.compile(r'^\+(\d+)ms \[([^\]]+)\]')

sess, ordem = {}, []
with open(P, encoding='utf-8') as f:
    for linha in f:
        linha = linha.strip()
        if not linha: continue
        try: d = json.loads(linha)
        except Exception: continue
        amb = d.get('ambiente') or {}
        ua = d.get('_ua') or amb.get('ua') or ''
        if not ('Macintosh' in ua or 'iPhone' in ua): continue
        s = d.get('sessao', '?')
        if s in ('sem-id',): continue
        sq = d.get('_servidor_quando')
        t = dt.datetime.fromisoformat(sq) if sq else None
        if s not in sess:
            sess[s] = {'dev': 'Mac' if 'Macintosh' in ua else 'iPhone', 'ev': [], 'amb': amb}
            ordem.append(s)
        sess[s]['ev'].append({'t': t, 'ms': d.get('ms_desde_abertura'), 'linhas': d.get('linhas') or []})
        if amb and not sess[s]['amb']: sess[s]['amb'] = amb

print('JANELA: de %s a %s UTC | %s a %s BRT' % (
    janela.strftime('%H:%M:%S'), now.strftime('%H:%M:%S'),
    janela.astimezone(BRT).strftime('%H:%M:%S'), now.astimezone(BRT).strftime('%H:%M:%S')))
print()

total_b = 0
tabela = []
for s in ordem:
    a = sess[s]
    ev = [e for e in a['ev'] if e['t']]
    ev.sort(key=lambda e: e['t'])
    if not ev or ev[-1]['t'] < janela: continue
    bats = sorted([e for e in ev if e['ms'] is not None], key=lambda e: e['ms'])
    total_b += len(bats)
    uniq = {}
    for e in bats:
        for L in e['linhas']: uniq[L] = True
    linhas = sorted(uniq, key=lambda L: int(LR.match(L).group(1)) if LR.match(L) else 0)
    inter = [L for L in linhas if LR.match(L) and LR.match(L).group(2) in ('click','pointerdown','touchend','tela')]
    erros = [L for L in linhas if LR.match(L) and LR.match(L).group(2) in ('erro','promise','console.error','console.warn')]
    gaps = []
    for i in range(1, len(bats)):
        g = (bats[i]['ms'] - bats[i-1]['ms'])/1000.0
        if g > 4: gaps.append((bats[i-1]['ms']/1000.0, g))
    dur = (bats[-1]['ms'] - bats[0]['ms'])/1000.0
    fim_gap = gaps[-1] if gaps else None
    ticket = fim_gap and abs(fim_gap[0] + fim_gap[1] - bats[-1]['ms']/1000.0) < 0.6
    tabela.append(dict(s=s, dev=a['dev'], tela=a['amb'].get('tela'), dpr=a['amb'].get('dpr'),
        ini=ev[0]['t'].astimezone(BRT).strftime('%H:%M:%S'), fim=ev[-1]['t'].astimezone(BRT).strftime('%H:%M:%S'),
        dur=int(dur), nb=len(bats), gaps=gaps, inter=inter, erros=erros, morreu=bool(ticket),
        ult=inter[-1] if inter else None))

print('SESSOES NA JANELA: %d | batidas %d' % (len(tabela), total_b))
print()
for x in tabela:
    print('%s %-6s %-9s %8s->%s dur=%4ss bat=%3d gaps>4s=%2d %-14s gapfinal=%s' % (
        x['s'], x['dev'], x['tela'], x['ini'], x['fim'], x['dur'], x['nb'], len(x['gaps']),
        ('%.1fs' % max([g[1] for g in x['gaps']])) if x['gaps'] else '-',
        ('%.1fs' % x['gaps'][-1][1]) if x['gaps'] else '-'))
print()
print('--- detalhe dos gaps (segundos) para os 6 maiores ---')
for x in sorted(tabela, key=lambda y: -y['dur'])[:6]:
    print(x['s'], x['dev'], x['ini'], 'dur=%ss' % x['dur'], 'gaps=%d' % len(x['gaps']))
    print('   primeiros gaps: ' + ', '.join('em %.0fs (+%.1fs)' % g for g in x['gaps'][:6]))
    print('   ultimos gaps:   ' + ', '.join('em %.0fs (+%.1fs)' % g for g in x['gaps'][-3:]))
    print('   erros unicos: ' + ' | '.join(sorted(set(e.split('] ')[1][:60] for e in x['erros'])))[:300])
