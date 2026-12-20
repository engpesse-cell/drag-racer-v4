import json, glob, datetime

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, 'r', errors='replace') as fh:
        for ln in fh:
            if 'Macintosh' not in ln and 'iPhone' not in ln:
                continue
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
            except Exception:
                continue
            a = r.get('ambiente') or {}
            q = a.get('quando') or r.get('_servidor_quando')
            try:
                t = datetime.datetime.fromisoformat(q.replace('Z', '+00:00'))
            except Exception:
                continue
            recs.append((t, r))
recs.sort(key=lambda x: x[0])
agora = datetime.datetime.now(datetime.timezone.utc)
rec_3h = [(t, r) for t, r in recs if t >= agora - datetime.timedelta(hours=3)]

for t, r in rec_3h:
    a = r.get('ambiente') or {}
    print("=" * 70)
    print("UTC", t.isoformat(), "| local CET", (t + datetime.timedelta(hours=1)).strftime('%Y-%m-%d %H:%M:%S'))
    print("sessao:", r.get('sessao'), "| tipo:", r.get('tipo'), "| motivo:", r.get('motivo'),
          "| ms_desde_abertura:", r.get('ms_desde_abertura'), "| enviados:", r.get('enviados'))
    print("ua:", (a.get('ua') or '')[:130])
    print("url:", a.get('url'), "| plat:", a.get('plataforma'), "| tela:", a.get('tela'), "| dpr:", a.get('dpr'), "| toque:", a.get('toque'))
    print("ip:", r.get('_ip'), "| servidor:", r.get('_servidor_quando'))
    for l in (r.get('linhas') or []):
        print("   ", l[:600])
    for k in r:
        if k not in ('sessao','tipo','motivo','ms_desde_abertura','enviados','ambiente','linhas','_ip','_ua','_referer','_servidor_quando'):
            print("  extra", k, "=", str(r[k])[:400])
