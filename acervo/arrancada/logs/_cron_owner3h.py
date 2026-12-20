import json, glob, datetime, collections

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("agora UTC:", now.isoformat(), "| corte:", cut.isoformat())

rows = []
for f in files:
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                d = json.loads(ln)
            except Exception:
                continue
            rows.append(d)

print("linhas carregadas:", len(rows))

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

# classify
kinds = collections.Counter()
for d in rows:
    u = ua(d)
    if 'iPhone' in u or 'iPad' in u:
        kinds['iOS'] += 1
    elif 'Macintosh' in u:
        kinds['Mac'] += 1
    elif 'Android' in u:
        kinds['Android'] += 1
    elif 'Headless' in u:
        kinds['Headless'] += 1
    elif 'Linux' in u:
        kinds['Linux'] += 1
    else:
        kinds['outro'] += 1
print("tipos de UA:", dict(kinds))

owner = []
for d in rows:
    u = ua(d)
    if 'Macintosh' in u or 'iPhone' in u or 'iPad' in u:
        t = ts(d)
        if t and t >= cut:
            d['_t'] = t
            owner.append(d)
print("\nlinhas do dono nas ultimas 3h:", len(owner))

for d in owner:
    print(" ", d['_t'].isoformat(), d.get('sessao'), '|', ua(d)[:90])
