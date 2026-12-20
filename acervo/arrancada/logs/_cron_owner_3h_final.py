import json, collections, datetime, re, os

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
print('VERSOES ATUAL gerado=', vs['gerado'])
print()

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
    ua = a0.get('ua', '')
    dev = 'Mac' if 'Macintosh' in ua else 'iPhone'
    ms = [x.get('ms_desde_abertura', 0) for x in l]
    dur = max(ms) / 1000.0
    print('=' * 70)
    print(f'SESSAO {s}  {dev}  url={a0.get("url")}')
    print(f'abriu {quando} (Brasília { (t0 - datetime.timedelta(hours=4)).strftime("%H:%M:%S") }) dur={dur:.0f}s batidas={len(l)} tela={a0.get("tela")}')
    # gaps
    gaps = []
    prev = None
    for x in l:
        m = x.get('ms_desde_abertura', 0)
        if prev is not None and m - prev > 4000:
            gaps.append((prev / 1000.0, m / 1000.0, (m - prev) / 1000.0))
        prev = m
    # intervalos tipicos
    d = [b - a for a, b in zip(ms, ms[1:])]
    print('gaps>4s:', len(gaps), gaps[:6] if gaps else '-')
    if d:
        print(f'intervalo mediano={sorted(d)[len(d)//2]}ms min={min(d)} max={max(d)}')
    # scripts / globais / build
    todas = []
    for x in l:
        todas.extend(x.get('linhas') or [])
    scr = [z for z in todas if '[scripts]' in z]
    glo = [z for z in todas if '[globais]' in z]
    bld = [z for z in todas if '[build]' in z]
    err = [z for z in todas if '[erro]' in z or '[exception]' in z]
    print('scripts:', scr[0][:300] if scr else 'AUSENTE')
    print('globais:', glo[0][:200] if glo else 'AUSENTE')
    if bld:
        try:
            j = json.loads(bld[0].split('[build]', 1)[1].strip())
            rep = j.get('arquivos', {})
            diff = {k: (rep.get(k), vs['arquivos'].get(k)) for k in set(rep) | set(vs['arquivos']) if rep.get(k) != vs['arquivos'].get(k)}
            print('build reportado gerado=', j.get('gerado'), 'n_arquivos=', len(rep))
            print('DIFERENCA vs versoes.json:', diff if diff else 'IDENTICO')
        except Exception as e:
            print('build parse err', e, bld[0][:200])
    else:
        print('build: AUSENTE')
    print('erros:', len(err))
    for e in err[:4]:
        print('   ', e[:160])
    # ultimos 5 eventos (nao-batida)
    ev = [z for z in todas if not any(k in z for k in ('[batida]',))]
    print('--- ultimos 8 eventos:')
    for e in ev[-8:]:
        print('   ', e[:230])
