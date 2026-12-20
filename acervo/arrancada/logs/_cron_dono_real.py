import json, glob, datetime, collections, re

recs = []
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln: continue
        try: recs.append(json.loads(ln))
        except Exception: pass

def amb(r): return r.get('ambiente') or {}
def ua(r): return r.get('_ua') or amb(r).get('ua') or ''
def ts(r):
    s = r.get('_servidor_quando') or ''
    try: return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

# DONO REAL = pt-BR + plataforma MacIntel (Safari de verdade), qualquer UA
def real_owner(r):
    a = amb(r)
    return a.get('idioma') == 'pt-BR' and a.get('plataforma') == 'MacIntel'

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
rt = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)  # placeholder
print("corte UTC:", cut.isoformat())

rows = sorted([r for r in recs if real_owner(r) and ts(r)], key=ts)
sess = collections.OrderedDict()
for r in rows:
    sess.setdefault(r['sessao'], []).append(r)

# build atual
vers = json.load(open('/root/arrancada/versoes.json'))
print("versoes.json gerado:", vers['gerado'], "arquivos:", len(vers['arquivos']))
print()

for sid, rs in sess.items():
    if ts(rs[-1]) < cut: continue
    a, b = ts(rs[0]), ts(rs[-1]); dur = (b-a).total_seconds()
    A = amb(rs[0])
    dev = 'Mac27.2/1440x900' if 'Version/27.2' in ua(rs[0]) else 'iPhone/393x852'
    gaps = []; prev = None
    for r in rs:
        t = ts(r)
        if prev and (t-prev).total_seconds() > 4:
            gaps.append((int((prev-a).total_seconds()), int((t-prev).total_seconds())))
        prev = t
    print("="*90)
    print(f"{sid} {dev} {a.strftime('%H:%M:%S')}->{b.strftime('%H:%M:%S')} dur={dur:.0f}s n={len(rs)} url={A.get('url')}")
    print(f"  gaps>4s ({len(gaps)}): {gaps[:14]}{' ...' if len(gaps)>14 else ''}")
    scr = glob_ = build = None; travas = 0; errs = 0
    for r in rs:
        for L in (r.get('linhas') or []):
            if '[scripts]' in L and not scr: scr = L.strip()
            if '[globais]' in L and not glob_: glob_ = L.strip()
            if '[build]' in L and not build: build = L.strip()
            if '[TRAVA]' in L: travas += 1
            if '[erro' in L or '[promise]' in L: errs += 1
    print(f"  scripts: {scr}")
    print(f"  globais: {glob_}")
    # hashes reportados
    if build:
        try:
            bj = json.loads(build.split('[build] ',1)[1])
            diff = {k: (kb, vers['arquivos'].get(k)) for k, kb in bj['arquivos'].items() if kb != vers['arquivos'].get(k)}
            print(f"  build reportado: gerado={bj['gerado']}  index={bj['arquivos'].get('index.html')}  jogo={bj['arquivos'].get('jogo.js')}  arquivos={len(bj['arquivos'])}")
            print(f"  DIVERGENCIA vs versoes.json: {diff if diff else 'nenhuma (identico)'}")
        except Exception as e:
            print("  build parse fail", e)
    print(f"  linhas TRAVA={travas}  erros={errs}")
    evs = []
    for r in rs:
        for L in (r.get('linhas') or []):
            if re.search(r'\[(click|pointerdown|tela|toque|tap)\]', L):
                evs.append((int((ts(r)-a).total_seconds()), L.strip()[:130]))
    print(f"  eventos interacao n={len(evs)}; ultimos 5:")
    for e in evs[-5:]:
        print(f"    +{e[0]}s {e[1]}")
    print("  ultimas 6 linhas da ultima batida:")
    for L in (rs[-1].get('linhas') or [])[-6:]:
        print(f"    | {L.strip()[:160]}")
