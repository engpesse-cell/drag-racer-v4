import json, os, datetime

AGORA = datetime.datetime(2026, 11, 18, 5, 39, 17, tzinfo=datetime.timezone.utc)
CORTE = AGORA - datetime.timedelta(hours=3)

def ts(s):
    try: return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception: return None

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
            if t is None or t < CORTE: continue
            rows.append((t, ln, os.path.basename(fn), d, amb))

rows.sort(key=lambda r: r[0])
print('BATIDAS DO DONO NA JANELA (3h):', len(rows), '| corte UTC', CORTE.isoformat())
for t, ln, arq, d, amb in rows:
    cli = amb.get('quando')
    tc = ts(cli) if cli else None
    print(f"\n=== serv={t.strftime('%H:%M:%S')}Z cliente={cli} ({(tc-t).total_seconds() if tc else 0:+.1f}s) linha={ln} sessao={d.get('sessao')} tipo={d.get('tipo')} motivo={d.get('motivo')} ms_abertura={d.get('ms_desde_abertura')} enviados={d.get('enviados')}")
    print('    url=', amb.get('url'), '| tela=', amb.get('tela'), '| janela=', amb.get('janela'), '| dpr=', amb.get('dpr'), '| toque=', amb.get('toque'), '| mem=', amb.get('memoria'), '| ip=', d.get('_ip'))
    L = d.get('linhas') or []
    print('    linhas=', len(L))
    for x in L:
        print('      ', x)
