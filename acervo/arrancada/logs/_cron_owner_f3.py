import json, glob, datetime as dt, collections, re

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
sess = collections.OrderedDict()
for f in files:
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: r=json.loads(ln)
        except Exception: continue
        sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

def ts(r):
    q=r.get('_servidor_quando')
    return dt.datetime.fromisoformat(q).astimezone(dt.timezone.utc) if q else None

now=dt.datetime.now(dt.timezone.utc); ini=now-dt.timedelta(hours=3)
BR=dt.timezone(dt.timedelta(hours=-3))
def b(t): return t.astimezone(BR).strftime('%H:%M:%S')

vs=json.load(open('/root/arrancada/versoes.json'))

def ms(l):
    m=re.match(r'\+(\d+)ms',l)
    return int(m.group(1)) if m else -1

rows=[]
for s,rs in sess.items():
    rs=[r for r in rs if ts(r)]
    if not rs: continue
    rs.sort(key=lambda r:(ts(r), r.get('ms_desde_abertura') or 0))
    ua=(rs[0].get('ambiente') or {}).get('ua') or rs[0].get('_ua') or ''
    if not any(k in ua for k in ('Macintosh','iPhone')): continue
    t0,t1=ts(rs[0]),ts(rs[-1])
    if t1<ini: continue
    rows.append((t0,t1,s,rs,ua))
rows.sort()

print(f"JANELA {b(ini)} -> {b(now)} Brasilia | {len(rows)} sessoes do dono\n")
for t0,t1,s,rs,ua in rows:
    dur=(t1-t0).total_seconds()
    amb=rs[0].get('ambiente') or {}
    dev='Mac' if 'Macintosh' in ua else 'iPhone'
    print(f"### {s} {dev} {amb.get('tela')} | {b(t0)}->{b(t1)} BR dur {dur:.0f}s n={len(rs)}")
    best=max(((r.get('linhas') or []) for r in rs), key=len)
    # dedup consecutive dups preserving order
    seq=[]
    for l in best:
        if not seq or seq[-1]!=l: seq.append(l)
    scr=[l for l in best if '[scripts]' in l]
    glo=[l for l in best if '[globais]' in l]
    bl=[l for l in best if '[build]' in l]
    print("  scripts:", scr[0][:160] if scr else "NAO REGISTRADO")
    print("  globais:", glo[0][:160] if glo else "NAO REGISTRADO")
    if bl:
        try:
            j=json.loads(bl[0].split('[build] ',1)[1])
            ig=sum(1 for k,v in vs['arquivos'].items() if j['arquivos'].get(k)!=v)
            print(f"  build reportado gerado={j['gerado']} n_arq={len(j['arquivos'])} | versoes.json gerado={vs['gerado']} | divergentes={ig} {'== IGUAL' if ig==0 else ''}")
        except Exception as e:
            print("  build parse err", e, bl[0][:200])
    else:
        print("  build: NAO REGISTRADO")
    gaps=[];prev=None
    for r in rs:
        t=ts(r)
        if prev and (t-prev).total_seconds()>4: gaps.append(((prev-t0).total_seconds(),(t-t0).total_seconds(),(t-prev).total_seconds()))
        prev=t
    print("  buracos:", "; ".join(f"{g[2]:.0f}s (seg {g[0]:.0f}->{g[1]:.0f})" for g in gaps) if gaps else "nenhum")
    ev=[l for l in seq if not any(k in l for k in ('[scripts]','[globais]','[build]','[tempo]'))]
    print("  ULTIMOS 5:")
    for l in ev[-5:]:
        print("   ", l[:190])
    print()
