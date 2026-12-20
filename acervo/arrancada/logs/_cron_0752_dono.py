import json, glob, datetime, collections, re

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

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
        try:
            d['_ts'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
        except Exception:
            continue
        recs.append(d)
recs.sort(key=lambda x: x['_ts'])
recent = [r for r in recs if r['_ts'] >= cut]

def ua_of(r):
    return r.get('_ua') or (r.get('ambiente') or {}).get('ua') or ''

owner = [r for r in recent if 'Macintosh' in ua_of(r) or 'iPhone' in ua_of(r)]
print("### registros do DONO nas ultimas 3h:", len(owner))
for r in owner:
    print(f"  {r['_ts'].isoformat()}  sessao={r.get('sessao')!r:20} tipo={r.get('tipo'):18} ms={r.get('ms_desde_abertura')} nlin={len(r.get('linhas') or [])} ua={ua_of(r)[:60]}")

sess = collections.OrderedDict()
for r in owner:
    sess.setdefault(r.get('sessao'), []).append(r)

print("\n" + "="*90)
for s, rs in sess.items():
    print(f"\n########## SESSAO {s}  ({len(rs)} registros) ##########")
    print("UA:", ua_of(rs[0]))
    amb = rs[0].get('ambiente') or {}
    print("ambiente.quando:", amb.get('quando'), " url:", amb.get('url'))
    # timeline
    frames = [(r['_ts'], r.get('ms_desde_abertura'), r.get('tipo'), len(r.get('linhas') or [])) for r in rs]
    print("\n-- batidas (servidor | ms_desde_abertura | delta_ms | tipo):")
    prev = None
    for t, ms, tp, nl in frames:
        d = '' if prev is None else int((t-prev).total_seconds()*1000)
        print(f"   {t.strftime('%H:%M:%S.%f')[:-3]} | {str(ms):>7} | {str(d):>7} | {tp}")
        prev = t
    # buracos
    print("\n-- buracos >4s (por ms_desde_abertura):")
    ms_list = [ms for t, ms, tp, nl in frames if isinstance(ms, int)]
    gaps = []
    for i in range(1, len(ms_list)):
        g = ms_list[i] - ms_list[i-1]
        if g > 4000:
            gaps.append((ms_list[i-1], ms_list[i], g))
            print(f"   travou em {ms_list[i-1]}ms -> voltou em {ms_list[i]}ms  (buraco de {g/1000:.1f}s)  ~segundo {ms_list[i-1]/1000:.1f}")
    if not gaps:
        print("   nenhum")
    print("\n-- buracos >4s (por relogio do servidor):")
    gapl = []
    for i in range(1, len(rs)):
        g = (rs[i]['_ts']-rs[i-1]['_ts']).total_seconds()
        if g > 4:
            gapl.append((rs[i-1]['_ts'], rs[i]['_ts'], g))
            print(f"   {rs[i-1]['_ts'].strftime('%H:%M:%S')} -> {rs[i]['_ts'].strftime('%H:%M:%S')}  ({g:.1f}s)")
    if not gapl:
        print("   nenhum")
    # linhas
    all_lines = []
    for r in rs:
        for L in (r.get('linhas') or []):
            if L not in all_lines:
                all_lines.append(L)
    print(f"\n-- linhas unicas acumuladas: {len(all_lines)}")
    for L in all_lines:
        print("   |", L[:400])
