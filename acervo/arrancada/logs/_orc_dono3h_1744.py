import json, glob, datetime, collections

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
rows = []
for f in files:
    with open(f, errors='replace') as fh:
        for i, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            try:
                d = json.loads(line)
            except Exception:
                continue
            rows.append((f, i, d))

def ts(d):
    s = d.get('_servidor_quando') or d.get('ambiente', {}).get('quando')
    if not s:
        return None
    try:
        return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    except Exception:
        return None

print("total linhas:", len(rows))
stamps = [ts(d) for _, _, d in rows]
stamps = [s for s in stamps if s]
print("min server ts:", min(stamps))
print("max server ts:", max(stamps))

# UA inventory by session
sess = collections.defaultdict(list)
for f, i, d in rows:
    sess[d.get('sessao')].append((ts(d), d, f, i))

print("\n=== sessions ordered by last activity ===")
order = sorted(sess.items(), key=lambda kv: (max([t for t,_,_,_ in kv[1] if t], default=datetime.datetime.min.replace(tzinfo=datetime.timezone.utc))))
for sid, items in order:
    times = [t for t, _, _, _ in items if t]
    uas = set()
    for _, d, _, _ in items:
        ua = d.get('_ua') or d.get('ambiente', {}).get('ua')
        if ua:
            uas.add(ua[:40])
    tipos = collections.Counter(d.get('tipo') for _, d, _, _ in items)
    print(f"{sid} | n={len(items)} | {min(times)} -> {max(times)} | ua={list(uas)} | {dict(tipos)}")
