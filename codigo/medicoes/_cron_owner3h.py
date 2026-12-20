import json, datetime as dt

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
now = dt.datetime.now(dt.timezone.utc)
janela = now - dt.timedelta(hours=3)
print('AGORA UTC', now.isoformat(timespec='seconds'), '| janela desde', janela.isoformat(timespec='seconds'))
print('BRT agora', (now - dt.timedelta(hours=3)).strftime('%H:%M:%S'))
print('=' * 90)

sess = {}
ordem = []
with open(P, encoding='utf-8') as f:
    for linha in f:
        linha = linha.strip()
        if not linha:
            continue
        try:
            d = json.loads(linha)
        except Exception:
            continue
        amb = d.get('ambiente') or {}
        ua = d.get('_ua') or amb.get('ua') or ''
        if not ('Macintosh' in ua or 'iPhone' in ua):
            continue
        s = d.get('sessao', '?')
        if s not in sess:
            sess[s] = {'ua': ua, 'dev': 'Mac' if 'Macintosh' in ua else 'iPhone',
                       'ev': [], 'abertura_amb': None, 'url': amb.get('url'),
                       'tela': amb.get('tela'), 'dpr': amb.get('dpr')}
            ordem.append(s)
        a = sess[s]
        sq = d.get('_servidor_quando')
        srv = dt.datetime.fromisoformat(sq) if sq else None
        a['ev'].append({
            't': srv,
            'tipo': d.get('tipo'),
            'motivo': d.get('motivo'),
            'ms': d.get('ms_desde_abertura'),
            'linhas': d.get('linhas') or [],
            'amb': amb,
            'enviados': d.get('enviados'),
            'ip': d.get('_ip'),
        })
        if amb.get('quando') and a['abertura_amb'] is None:
            a['abertura_amb'] = amb.get('quando')
        if amb.get('url'):
            a['url'] = amb.get('url')
        if amb.get('tela'):
            a['tela'] = amb.get('tela')
        if amb.get('dpr'):
            a['dpr'] = amb.get('dpr')

def brt(t):
    return (t - dt.timedelta(hours=3)).strftime('%H:%M:%S')

for s in ordem:
    a = sess[s]
    ev = [e for e in a['ev'] if e['t']]
    ev.sort(key=lambda e: e['t'])
    if not ev:
        continue
    ini, fim = ev[0]['t'], ev[-1]['t']
    if fim < janela:
        continue
    dur = (fim - ini).total_seconds()
    print('### SESSAO', s, '|', a['dev'], '| tela', a['tela'], 'dpr', a['dpr'])
    print('   URL', a['url'])
    print('   abertura(BRT) %s  fim(BRT) %s  duracao %.0fs  batidas=%d' % (
        brt(ini), brt(fim), dur, len([e for e in ev if e['tipo'] == 'batida'])))
    # gaps entre batidas
    bats = [e for e in ev if e['tipo'] == 'batida' and e['ms'] is not None]
    bats.sort(key=lambda e: e['ms'])
    instr = None
    for e in ev:
        if e['tipo'] == 'abertura-principal':
            instr = e['t']
    print('   abertura_ambiente.quando =', a['abertura_amb'])
    # gap analysis on client ms axis
    gaps = []
    for i in range(1, len(bats)):
        d0, d1 = bats[i - 1]['ms'], bats[i]['ms']
        g = (d1 - d0) / 1000.0
        if g > 4:
            gaps.append((d0 / 1000.0, d1 / 1000.0, g))
    if gaps:
        print('   BURACOS>4s: ' + '; '.join('%.1fs->%.1fs (%.1fs)' % g for g in gaps))
    else:
        print('   BURACOS>4s: nenhum')
    # scripts / globais
    scripts = globais = build = None
    for e in ev:
        for L in e['linhas']:
            if '[scripts]' in L and scripts is None:
                scripts = L
            if '[globais]' in L and globais is None:
                globais = L
            if '[build]' in L and build is None:
                build = L
    print('   SCRIPTS:', scripts)
    print('   GLOBAIS:', globais)
    if build:
        print('   BUILD(reportado):', build[:400])
    # eventos nao-batida
    eventos = [e for e in ev if e['tipo'] not in ('batida', 'abertura-principal')]
    print('   EVENTOS (%d):' % len(eventos))
    for e in eventos[-5:]:
        print('     %s %s %s' % (brt(e['t']), e['tipo'], (e['linhas'][0][:180] if e['linhas'] else '')))
    # ultimas linhas quaisquer antes de morrer
    ult = [L for e in ev[-3:] for L in e['linhas']]
    print('   ULTIMAS LINHAS:', ' || '.join(ult[-4:])[:400])
    print()
