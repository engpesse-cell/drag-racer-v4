import json, os, datetime

AGORA = datetime.datetime(2026, 11, 18, 5, 39, 17, tzinfo=datetime.timezone.utc)
CORTE = AGORA - datetime.timedelta(hours=3)

def ts(s):
    try:
        return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception:
        return None

rows = []
for fn in ['/root/arrancada/logs/acessos-2026-11-18.jsonl', '/root/arrancada/logs/acessos-2026-11-17.jsonl']:
    if not os.path.exists(fn): continue
    with open(fn, errors='replace') as f:
        for ln, line in enumerate(f, 1):
            line = line.strip()
            if not line: continue
            try: d = json.loads(line)
            except Exception: continue
            amb = d.get('ambiente') or {}
            ua = amb.get('ua') or d.get('_ua') or ''
            if 'Macintosh' not in ua and 'iPhone' not in ua: continue
            t = ts(d.get('_servidor_quando')) or ts(amb.get('quando', ''))
            if t is None: continue
            rows.append((t, ln, fn, d, amb))

rows.sort(key=lambda r: r[0])
print('batidas do dono (arquivo todo):', len(rows))
for t, ln, fn, d, amb in rows:
    cli = amb.get('quando')
    tc = ts(cli) if cli else None
    print(f"\n=== serv={d.get('_servidor_quando')} cliente={cli} desvio={(tc-t).total_seconds() if tc else '?'}s")
    print('arq=', os.path.basename(fn), 'linha=', ln, 'sessao=', d.get('sessao'), 'tipo=', d.get('tipo'), 'ip=', d.get('_ip'))
    print('url=', amb.get('url'), '| tela=', amb.get('tela'), '| janela=', amb.get('janela'), '| dpr=', amb.get('dpr'), '| toque=', amb.get('toque'), '| mem=', amb.get('memoria'))
    print('chaves=', list(d.keys()))
    for k in d:
        if k in ('ambiente', 'linhas', '_servidor_quando', '_ip', '_ua', '_referer', 'sessao', 'tipo'):
            continue
        print('  ', k, '=', json.dumps(d[k], ensure_ascii=False)[:400])
    print('  linhas (', len(d.get('linhas') or []), '):')
    for L in (d.get('linhas') or []):
        print('    ', L)
