import json, glob, datetime, collections

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

rows = []
for f in files:
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                rows.append(json.loads(ln))
            except Exception:
                pass

def ts(d):
    v = d.get('_servidor_quando') or d.get('ambiente', {}).get('quando')
    if not v:
        return None
    v = v.replace('Z', '+00:00')
    try:
        t = datetime.datetime.fromisoformat(v)
    except Exception:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=datetime.timezone.utc)
    return t

def ua(d):
    return d.get('ambiente', {}).get('ua') or d.get('_ua') or ''

owner = []
for d in rows:
    u = ua(d)
    if 'Macintosh' in u or 'iPhone' in u or 'iPad' in u:
        t = ts(d)
        if t and t >= cut:
            d['_t'] = t
            owner.append(d)

owner.sort(key=lambda d: d['_t'])

byname = collections.defaultdict(list)
for d in owner:
    byname[d.get('sessao')].append(d)

for s, lst in byname.items():
    print("=" * 100)
    print("SESSAO", s, "| linhas:", len(lst))
    print("UA:", ua(lst[0]))
    print("URL:", lst[0].get('ambiente', {}).get('url'))
    amb = lst[0].get('ambiente', {})
    print("plataforma:", amb.get('plataforma'), "| tela:", amb.get('tela'), "| janela:", amb.get('janela'),
          "| dpr:", amb.get('dpr'), "| toque:", amb.get('toque'), "| idioma:", amb.get('idioma'))
    t0 = lst[0]['_t']
    t1 = lst[-1]['_t']
    print("primeira:", t0.isoformat(), "| ultima:", t1.isoformat(), "| duracao:", round((t1-t0).total_seconds(), 1), "s")
    gaps = []
    prev = None
    for d in lst:
        if prev:
            g = (d['_t'] - prev).total_seconds()
            gaps.append(round(g, 2))
        prev = d['_t']
    print("intervalos(s):", gaps)
    for d in lst:
        print("  ---")
        print("   tipo:", d.get('tipo'), "| motivo:", d.get('motivo'),
              "| ms_abertura:", d.get('ms_desde_abertura'), "| enviados:", d.get('enviados'))
        print("   quando(amb):", d.get('ambiente', {}).get('quando'))
        for L in d.get('linhas', []):
            print("   |", L[:400])
