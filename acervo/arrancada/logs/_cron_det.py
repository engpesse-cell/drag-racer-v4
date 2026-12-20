import json, glob, datetime, collections, re

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
recs = []
for f in files:
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln: continue
            try: recs.append(json.loads(ln))
            except Exception: pass

def ua_of(r): return r.get('_ua') or (r.get('ambiente') or {}).get('ua') or ''
def is_owner(r): return ('Macintosh' in ua_of(r)) or ('iPhone' in ua_of(r))
def ts(r):
    s = r.get('_servidor_quando') or ''
    try: return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)

own = sorted([r for r in recs if is_owner(r) and ts(r)], key=ts)
sess = collections.OrderedDict()
for r in own:
    sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

EVT = re.compile(r'\[(tela|clique|toque|acao|evento|tap|click|erro|erro-js|falha|pointer|botao|som|audio)\]', re.I)

for sid, rows in sess.items():
    if ts(rows[0]) < cut and ts(rows[-1]) < cut:
        continue
    a, b = ts(rows[0]), ts(rows[-1])
    dur = (b-a).total_seconds()
    ua = ua_of(rows[0])
    dev = 'iPhone' if 'iPhone' in ua else 'Mac'
    amb = (rows[0].get('ambiente') or {})
    print("="*100)
    print(f"SESS {sid}  {dev}  {a.strftime('%H:%M:%S')} -> {b.strftime('%H:%M:%S')} UTC  dur={dur:.0f}s  n={len(rows)}")
    print(f"  url0={amb.get('url')} tela={amb.get('tela')} dpr={amb.get('dpr')} ua={ua.split('Version/')[-1][:12] if 'Version/' in ua else ua[:40]}")
    # tipos
    tipos = collections.Counter(r.get('tipo') for r in rows)
    motivos = collections.Counter(r.get('motivo') for r in rows)
    print("  tipos:", dict(tipos), " motivos:", dict(motivos))
    # gaps
    prev = None
    gaps = []
    for r in rows:
        t = ts(r)
        if prev:
            d = (t-prev).total_seconds()
            if d > 4:
                gaps.append((round((prev-a).total_seconds()), round(d), r.get('tipo'), r.get('motivo')))
        prev = t
    print(f"  BURACOS>4s: {gaps if gaps else 'nenhum'}")
    # scripts / globais / build
    seen = {}
    for r in rows:
        for L in (r.get('linhas') or []):
            for key in ('[scripts]', '[globais]', '[build]', '[erro', '[falha'):
                if key in L:
                    seen.setdefault(key, L)
    for k, v in seen.items():
        print(f"  {k}: {v[:300]}")
    # eventos (todas linhas, exceto ruido de batida)
    evs = []
    for r in rows:
        for L in (r.get('linhas') or []):
            if EVT.search(L):
                evs.append((round((ts(r)-a).total_seconds()), L.strip()[:160]))
    print(f"  EVENTOS n={len(evs)}; ultimos 5:")
    for e in evs[-5:]:
        print(f"    +{e[0]}s {e[1]}")
    # ultimas linhas quaisquer
    lastrows = rows[-1]
    print(f"  ULTIMA linha (tipo={lastrows.get('tipo')} motivo={lastrows.get('motivo')} ms={lastrows.get('ms_desde_abertura')}):")
    for L in (lastrows.get('linhas') or [])[-6:]:
        print(f"    | {L.strip()[:200]}")
