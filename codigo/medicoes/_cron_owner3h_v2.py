import json, datetime as dt, re

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
now = dt.datetime.now(dt.timezone.utc)
janela = now - dt.timedelta(hours=3)

def brt(t):
    return (t - dt.timedelta(hours=3)).strftime('%H:%M:%S')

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
            sess[s] = {'dev': 'Mac' if 'Macintosh' in ua else 'iPhone', 'ev': [],
                       'amb0': amb, 'motivos': []}
            ordem.append(s)
        a = sess[s]
        sq = d.get('_servidor_quando')
        a['ev'].append({
            't': dt.datetime.fromisoformat(sq) if sq else None,
            'tipo': d.get('tipo'),
            'motivo': d.get('motivo'),
            'ms': d.get('ms_desde_abertura'),
            'linhas': d.get('linhas') or [],
        })
        a['motivos'].append(d.get('motivo'))
        if amb and not a['amb0']:
            a['amb0'] = amb

TELA_RE = re.compile(r'\[(click|pointerdown|keydown|tela|TRAVA|erro|ERRO|globais|scripts|build)\]')

for s in ordem:
    a = sess[s]
    ev = [e for e in a['ev'] if e['t']]
    ev.sort(key=lambda e: e['t'])
    if not ev:
        continue
    if ev[-1]['t'] < janela:
        continue
    # beat timeline with all log lines stamped by (abertura_ms + linha_ms)
    batidas = [e for e in ev if e['ms'] is not None]
    batidas.sort(key=lambda e: e['ms'])
    ms0 = batidas[0]['ms'] if batidas else 0
    t0 = ev[0]['t']
    print('=' * 100)
    print('SESSAO %s | %s | tela %s dpr %s' % (s, a['dev'], a['amb0'].get('tela'), a['amb0'].get('dpr')))
    print('  abertura BRT %s | ultima batida BRT %s | span %.0fs | batidas %d | motivos %s' % (
        brt(t0), brt(ev[-1]['t']), (ev[-1]['t'] - t0).total_seconds(), len(batidas),
        sorted(set(x for x in a['motivos'] if x))))
    # gaps
    gaps = []
    for i in range(1, len(batidas)):
        g = (batidas[i]['ms'] - batidas[i - 1]['ms']) / 1000.0
        if g > 4:
            gaps.append((batidas[i - 1]['ms'] / 1000.0, batidas[i]['ms'] / 1000.0, g))
    print('  GAPS>4s: %d' % len(gaps))
    if gaps:
        top = sorted(gaps, key=lambda x: -x[2])[:6]
        print('    maiores: ' + '; '.join('%.0fs->%.0fs (%.1fs)' % g for g in top))
        print('    primeiro: %.1fs->%.1fs (%.1fs)' % gaps[0])
    # event lines flattened with time
    evl = []
    for e in batidas:
        for L in e['linhas']:
            m = re.match(r'\+(\d+)ms (.*)', L)
            if not m:
                continue
            ms = int(m.group(1))
            evl.append((ms, m.group(2)))
    # dedupe identical consecutive
    evl_sorted = evl
    script = [x for x in evl_sorted if x[1].startswith('[scripts]')]
    glob_ = [x for x in evl_sorted if x[1].startswith('[globais]')]
    build = [x for x in evl_sorted if x[1].startswith('[build]')]
    print('  scripts(t=%sms): %s' % (script[0][0] / 1000 if script else '?', script[0][1][:160] if script else 'AUSENTE'))
    print('  globais(t=%sms): %s' % (glob_[0][0] / 1000 if glob_ else '?', glob_[0][1][:160] if glob_ else 'AUSENTE'))
    if build:
        b = build[0][1]
        try:
            j = json.loads(b[len('[build] '):])
            print('  build: gerado=%s arquivos=%s' % (j.get('gerado'), ','.join('%s=%s' % kv for kv in list(j.get('arquivos', {}).items())[:4]) + ' ...(%d)' % len(j.get('arquivos', {}))))
        except Exception:
            print('  build:', b[:200])
    # eventos de interacao
    inter = [x for x in evl_sorted if re.match(r'\[(click|pointerdown|keydown|tela|TRAVA|erro|ERRO)\]', x[1])]
    print('  interacoes=%d' % len(inter))
    print('  ULTIMAS 5:')
    for ms, L in inter[-5:]:
        print('    %7.1fs %s' % (ms / 1000.0, L[:200]))
    # o que veio DEPOIS do maior gap
    if gaps:
        gmax = max(gaps, key=lambda x: x[2])
        depois = [x for x in inter if x[0] / 1000.0 >= gmax[1]][:3]
        antes = [x for x in inter if x[0] / 1000.0 <= gmax[0]][-2:]
        print('  MAIOR GAP %.1fs (%.1f->%.1f). antes: %s | depois: %s' % (
            gmax[2], gmax[0], gmax[1],
            (antes[-1][1][:90] if antes else '-'), (depois[0][1][:90] if depois else '-')))
    print()
