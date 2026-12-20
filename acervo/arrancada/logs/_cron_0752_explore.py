import json, glob, datetime, collections

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("agora UTC:", now.isoformat(), "corte:", cut.isoformat())

recs = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln:
            continue
        try:
            d = json.loads(ln)
        except Exception:
            continue
        t = d.get('_servidor_quando')
        try:
            ts = datetime.datetime.fromisoformat(t)
        except Exception:
            continue
        d['_ts'] = ts
        d['_file'] = f.split('/')[-1]
        recs.append(d)

recs.sort(key=lambda x: x['_ts'])
print("total registros:", len(recs), "range:", recs[0]['_ts'], "->", recs[-1]['_ts'])

recent = [r for r in recs if r['_ts'] >= cut]
print("ultimas 3h:", len(recent))

# sessoes recentes
sess = collections.OrderedDict()
for r in recent:
    sess.setdefault(r.get('sessao'), []).append(r)

for s, rs in sess.items():
    uas = set((r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '') for r in rs)
    print("\n=== sessao", s, "batidas:", len(rs))
    for ua in uas:
        print("   UA:", ua[:120])
    print("   primeira:", rs[0]['_ts'].isoformat(), "ultima:", rs[-1]['_ts'].isoformat(),
          "dur:", (rs[-1]['_ts']-rs[0]['_ts']).total_seconds())
    print("   ms_desde_abertura:", [r.get('ms_desde_abertura') for r in rs][:60])
    print("   tipos:", collections.Counter(r.get('tipo') for r in rs))
    print("   n linhas (ultimo):", len(rs[-1].get('linhas') or []))
