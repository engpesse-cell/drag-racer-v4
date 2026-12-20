import json, collections, datetime

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
now = datetime.datetime(2026, 11, 17, 18, 6, 16, tzinfo=datetime.timezone.utc)
corte = now - datetime.timedelta(hours=3)

rows = collections.defaultdict(list)
for ln in open(LOG):
    ln = ln.strip()
    if not ln:
        continue
    try:
        o = json.loads(ln)
    except Exception:
        continue
    a = o.get('ambiente') or {}
    ua = a.get('ua', '')
    if 'Macintosh' in ua or 'iPhone' in ua:
        rows[o.get('sessao')].append(o)

vs = json.load(open('/root/arrancada/versoes.json'))
EVENTOS = ('[click]', '[pointerdown]', '[touchstart]', '[tela]', '[tecla]', '[keydown]')

out = []
for s, l in sorted(rows.items(), key=lambda kv: kv[1][0].get('ambiente', {}).get('quando', '')):
    l.sort(key=lambda x: x.get('ms_desde_abertura', 0))
    a0 = l[0].get('ambiente') or {}
    quando = a0.get('quando', '')
    try:
        t0 = datetime.datetime.fromisoformat(quando.replace('Z', '+00:00'))
    except Exception:
        continue
    if t0 < corte:
        continue
    br = (t0 - datetime.timedelta(hours=4))
    dev = 'Mac' if 'Macintosh' in a0.get('ua', '') else 'iPhone'
    ms = [x.get('ms_desde_abertura', 0) for x in l]
    dur = max(ms) / 1000.0
    gaps = []
    prev = None
    for m in ms:
        if prev is not None and m - prev > 4000:
            gaps.append((round(prev / 1000, 1), round(m / 1000, 1), round((m - prev) / 1000, 1)))
        prev = m
    todas = []
    for x in l:
        todas.extend(x.get('linhas') or [])
    scr = [z for z in todas if '[scripts]' in z]
    glo = [z for z in todas if '[globais]' in z]
    # eventos de interacao reais
    ev = [z for z in todas if any(k in z for k in EVENTOS)]
    erros = [z for z in todas if '[erro]' in z]
    print('###', s, dev, f'abriu={quando} BR={br.strftime("%H:%M:%S")} dur={dur:.0f}s batidas={len(l)} tela={a0.get("tela")}')
    print('  gaps>4s:', len(gaps), gaps)
    print('  scripts:', (scr[0].split('[scripts]')[-1].strip() if scr else 'AUSENTE'))
    print('  globais:', (glo[0].split('[globais]')[-1].strip() if glo else 'AUSENTE'))
    print('  erros:', len(erros), '| ultimo:', erros[-1][:90] if erros else '-')
    print('  ULTIMOS 5 EVENTOS:')
    for e in ev[-5:]:
        print('   ', e[:200])
    if not ev:
        print('    (nenhum evento de clique/tela — morreu antes de instrumentar)')
    print()
