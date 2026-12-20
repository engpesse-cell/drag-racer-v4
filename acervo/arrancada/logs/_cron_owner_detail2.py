import json, glob, datetime as dt, collections, re, os

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
sess = collections.OrderedDict()
for f in files:
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if not ln: continue
        try: r = json.loads(ln)
        except Exception: continue
        sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

def ts(r):
    q = r.get('_servidor_quando')
    return dt.datetime.fromisoformat(q).astimezone(dt.timezone.utc) if q else None

now = dt.datetime.now(dt.timezone.utc)
ini = now - dt.timedelta(hours=3)
BR = dt.timezone(dt.timedelta(hours=-3))
def b(t): return t.astimezone(BR).strftime('%H:%M:%S')

OWNER = ('Macintosh','iPhone')
out = []
for s, rs in sess.items():
    rs = [r for r in rs if ts(r)]
    if not rs: continue
    rs.sort(key=lambda r: (ts(r), r.get('ms_desde_abertura') or 0))
    ua = (rs[0].get('ambiente') or {}).get('ua') or rs[0].get('_ua') or ''
    if not any(k in ua for k in OWNER): continue
    t0, t1 = ts(rs[0]), ts(rs[-1])
    if t1 < ini: continue
    out.append((t0, t1, s, rs))

out.sort()
print(f"== SESSOES DO DONO NA JANELA ({len(out)}) janela {b(ini)}-{b(now)} Brasilia ==")
print()
for t0, t1, s, rs in out:
    dur = (t1-t0).total_seconds()
    amb = rs[0].get('ambiente') or {}
    ua = amb.get('ua','')
    dev = 'Mac' if 'Macintosh' in ua else ('iPhone' if 'iPhone' in ua else '?')
    print(f"--- {s} | {dev} | abre {b(t0)} fecha {b(t1)} BR | dur {dur:.1f}s | {len(rs)} batidas | tela {amb.get('tela')} janela {amb.get('janela')} | url {amb.get('url')}")
    # gaps
    gaps=[]
    prev=None
    for r in rs:
        t=ts(r)
        if prev is not None:
            d=(t-prev).total_seconds()
            if d>4: gaps.append(((prev-t0).total_seconds(), (t-t0).total_seconds(), d))
        prev=t
    if gaps:
        for g in gaps[:6]:
            print(f"    BURACO {g[2]:.1f}s  do segundo {g[0]:.0f} ao {g[1]:.0f} (t={b(t0+dt.timedelta(seconds=g[0]))}->{b(t0+dt.timedelta(seconds=g[1]))})")
    else:
        print("    BURACO nenhum >4s")
    # intervalos normais
    ds=[(ts(rs[i+1])-ts(rs[i])).total_seconds() for i in range(len(rs)-1)]
    if ds:
        print(f"    intervalo med={sorted(ds)[len(ds)//2]:.1f}s max={max(ds):.1f}s n_saltos>4s={sum(1 for x in ds if x>4)}")
    lin = rs[0].get('linhas') or []
    for l in lin:
        if '[scripts]' in l or '[globais]' in l or '[build]' in l or '[init]' in l or '[tempo]' in l:
            print("    L:", l[:400])
    # ultimos eventos (todas as linhas nao-batida do ultimo registro de linhas que muda)
    # reconstruir timeline de linhas: cada registro repete o array; pegar maior array
    best=None
    for r in rs:
        L=r.get('linhas') or []
        if best is None or len(L)>len(best): best=L
    print(f"    total linhas no maior snapshot: {len(best)}")
    ev=[l for l in best if not any(k in l for k in ('[scripts]','[globais]','[build]','[tempo]','[init]'))]
    print("    ULTIMOS EVENTOS:")
    for l in (best[-8:] if best else []):
        print("      ", l[:220])
    print()
