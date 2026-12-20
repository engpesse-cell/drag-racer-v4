import json, datetime as dt, re, collections

P = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
now = dt.datetime.now(dt.timezone.utc)
janela = now - dt.timedelta(hours=3)
BRT = dt.timezone(dt.timedelta(hours=-3))

def hm(t):
    return t.astimezone(BRT).strftime('%H:%M:%S')

sess = {}
ordem = []
semid = []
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
        sq = d.get('_servidor_quando')
        t = dt.datetime.fromisoformat(sq) if sq else None
        if s == 'sem-id':
            semid.append((t, d.get('motivo'), d.get('ms_desde_abertura'), ua[:20]))
            continue
        if s not in sess:
            sess[s] = {'dev': 'Mac' if 'Macintosh' in ua else 'iPhone', 'ev': [], 'amb0': {}, 'url': None}
            ordem.append(s)
        a = sess[s]
        a['ev'].append({'t': t, 'tipo': d.get('tipo'), 'ms': d.get('ms_desde_abertura'),
                        'linhas': d.get('linhas') or []})
        if amb and not a['amb0']:
            a['amb0'] = amb
        if amb.get('url'):
            a['url'] = amb.get('url')

print('### sem-id: %d batidas, UA=%s, de %s ate %s' % (
    len(semid), semid[0][3] if semid else '-',
    hm(min(x[0] for x in semid)) if semid else '-', hm(max(x[0] for x in semid)) if semid else '-'))
ms_semid = sorted(x[2] for x in semid if x[2] is not None)
print('    ms_desde_abertura: min=%s max=%s | motivos=%s' % (
    ms_semid[0] if ms_semid else '-', ms_semid[-1] if ms_semid else '-',
    dict(collections.Counter(x[1] for x in semid))))
print()

LINHA_RE = re.compile(r'^\+(\d+)ms \[([^\]]+)\]')
INTER_TIPOS = ('click', 'pointerdown', 'touchend', 'keydown', 'tela')
ERRO_TIPOS = ('erro', 'promise', 'console.error', 'console.warn', 'rede')
for s in ordem:
    a = sess[s]
    ev = [e for e in a['ev'] if e['t']]
    ev.sort(key=lambda e: e['t'])
    if not ev or ev[-1]['t'] < janela:
        continue
    bats = [e for e in ev if e['ms'] is not None]
    bats.sort(key=lambda e: e['ms'])
    # dedupe lines (buffer reenviado a cada batida)
    uniq = {}
    for e in bats:
        for L in e['linhas']:
            uniq[L] = True
    def msd(L):
        m = LINHA_RE.match(L)
        return int(m.group(1)) if m else 0
    linhas = sorted(uniq.keys(), key=msd)
    inter = [L for L in linhas if LINHA_RE.match(L) and LINHA_RE.match(L).group(2) in INTER_TIPOS]
    erros = [L for L in linhas if LINHA_RE.match(L) and LINHA_RE.match(L).group(2) in ERRO_TIPOS]
    travas = [L for L in linhas if LINHA_RE.match(L) and LINHA_RE.match(L).group(2) == 'TRAVA']

    ms0 = bats[0]['ms'] / 1000.0
    msN = bats[-1]['ms'] / 1000.0
    gaps = []
    for i in range(1, len(bats)):
        g = (bats[i]['ms'] - bats[i - 1]['ms']) / 1000.0
        if g > 4:
            gaps.append((bats[i - 1]['ms'] / 1000.0, bats[i]['ms'] / 1000.0, g))
    print('=' * 96)
    print('%s | %s | %s | tela %s dpr %s | janela %s | batidas %d' % (
        s, a['dev'], a['url'], a['amb0'].get('tela'), a['amb0'].get('dpr'),
        a['amb0'].get('janela'), len(bats)))
    print('  ABRIU %s BRT | ULTIMA BATIDA %s BRT | 1a batida t=%+.1fs  ultima t=%.1fs  => %.0fs (%.1f min)' % (
        hm(ev[0]['t']), hm(ev[-1]['t']), ms0, msN, msN - ms0, (msN - ms0) / 60))
    print('  BURACOS>4s: %d | maior %.1fs | final: %s' % (
        len(gaps), max([g[2] for g in gaps], default=0),
        ('ultima batida veio %.1fs depois da anterior -> MORREU' % gaps[-1][2]) if gaps and gaps[-1][1] >= msN - 0.001 else 'ultima batida no ritmo normal -> FECHOU/parou limpo'))
    if gaps:
        primeiros = gaps[:3]
        print('    primeiros: ' + '; '.join('em %.1fs (%.1f->%.1f)' % (g[0], g[0], g[1]) for g in primeiros))
        top = sorted(gaps, key=lambda x: -x[2])[:3]
        print('    maiores: ' + '; '.join('%.1fs->%.1fs (%.1fs)' % g for g in top))
    print('  LINHAS unicas=%d | interacoes=%d | TRAVA=%d | erros/console=%d' % (
        len(linhas), len(inter), len(travas), len(erros)))
    print('  ULTIMOS 5 EVENTOS:')
    for L in inter[-5:]:
        print('     ' + L[:170])
    if erros:
        print('  ERROS:')
        for L in erros[-5:]:
            print('     ' + L[:170])
    if travas:
        print('  TRAVA (ultimas 3): ' + ' ; '.join(x.split('] ')[1] for x in travas[-3:]))
    print()
