import json, glob, datetime
from collections import defaultdict

agora = datetime.datetime.now(datetime.timezone.utc)
corte = agora - datetime.timedelta(hours=3)
regs=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except Exception: continue
        ts=d.get('_servidor_quando') or d.get('ambiente',{}).get('quando')
        if not ts: continue
        try: d['_t']=datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))
        except Exception: continue
        regs.append(d)
jan=[r for r in regs if r['_t']>=corte]
def ua(r): return r.get('_ua') or r.get('ambiente',{}).get('ua') or ''
donos=[r for r in jan if 'Macintosh' in ua(r) or 'iPhone' in ua(r)]

print("CHAVES de uma batida:", sorted(jan[0].keys()))
print("CHAVES abertura:", sorted([r for r in jan if r.get('tipo')=='abertura-principal'][0].keys()))
print()
# quais chaves existem em qualquer registro dono
kc=defaultdict(int)
for r in donos:
    for k,v in r.items():
        if v not in (None,[],{},''): kc[k]+=1
print("CHAVES preenchidas nos registros do dono:", dict(kc))
print()
by=defaultdict(list)
for r in donos: by[r.get('sessao')].append(r)
for s,rs in sorted(by.items(), key=lambda kv: min(x['_t'] for x in kv[1])):
    rs.sort(key=lambda x:x['_t'])
    t0,t1=rs[0]['_t'],rs[-1]['_t']
    print("="*80)
    print(f"SESSAO {s}: {t0:%H:%M:%S.%f}..{t1:%H:%M:%S.%f}  dur={(t1-t0).total_seconds():.1f}s  n={len(rs)}")
    # gaps
    gaps=[]
    prev=None
    for r in rs:
        if prev is not None:
            dt=(r['_t']-prev).total_seconds()
            gaps.append((prev.strftime('%H:%M:%S'), r['_t'].strftime('%H:%M:%S'), round(dt,2)))
        prev=r['_t']
    grandes=[g for g in gaps if g[2]>4]
    print("  gaps>4s:", grandes if grandes else "nenhum")
    print("  gap max:", max([g[2] for g in gaps], default=None))
    # eventos: linhas de todos os registros, ordenadas, únicas
    ev=[]
    for r in rs:
        for l in (r.get('linhas') or []):
            ev.append((r['_t'].strftime('%H:%M:%S'), l))
    print("  total linhas coletadas:", len(ev))
    # eventos que não são snapshot repetido: procura [clique]/[toque]/[tela]/[erro]/[fps]
    interessantes=[e for e in ev if any(k in e[1] for k in ('[clique','[toque','[tela','[erro','[falha','[acao','[fps','[build','[scripts','[globais','[tempo'))]
    vistos=set(); uniq=[]
    for t,l in interessantes:
        key=l.split(']')[0]+']'+l[l.find(']')+1:][:120]
        if key in vistos: continue
        vistos.add(key); uniq.append((t,l))
    for t,l in uniq[:25]:
        print(f"    {t} {l[:300]}")
    # textos de eventos de interacao reais
    inter=[(t,l) for t,l in ev if ('click' in l or 'toque' in l or 'tap' in l or 'keydown' in l)]
    print("  interacoes:", inter[-5:] if inter else "nenhuma")
