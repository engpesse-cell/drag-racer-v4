import json, glob, datetime, collections, os

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                d = json.loads(ln)
            except Exception:
                continue
            ts = d.get('_servidor_quando')
            if not ts:
                continue
            t = datetime.datetime.fromisoformat(ts)
            d['_t'] = t
            d['_file'] = os.path.basename(f)
            d['_ln'] = ln
            rows.append(d)

print("total linhas:", len(rows))
print("janela:", cut.isoformat(), "->", now.isoformat())
print("primeira:", rows[0]['_t'].isoformat(), "ultima:", rows[-1]['_t'].isoformat())

# UA inventory
uas = collections.Counter(r.get('_ua', '') for r in rows)
print("\n=== UAs ===")
for ua, n in uas.most_common():
    print(n, "|", ua)

owner = [r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
print("\n=== linhas com UA dono (total):", len(owner))
if owner:
    print("range dono:", owner[0]['_t'].isoformat(), "->", owner[-1]['_t'].isoformat())
    sess = collections.Counter(r.get('sessao') for r in owner)
    print("sessoes dono:", dict(sess))

owner3 = [r for r in owner if r['_t'] >= cut]
print("\n=== linhas dono na janela 3h:", len(owner3))
if owner3:
    sess3 = collections.Counter(r.get('sessao') for r in owner3)
    print("sessoes na janela:", dict(sess3))
    for s in sess3:
        ss = [r for r in owner3 if r.get('sessao') == s]
        print(f"  {s}: {ss[0]['_t'].isoformat()} -> {ss[-1]['_t'].isoformat()}  ({len(ss)} linhas)")
