import json, datetime as dt
from collections import defaultdict

F='/root/arrancada/logs/acessos-2026-11-17.jsonl'
VJ='/root/arrancada/versoes.json'
NOW=dt.datetime(2026,11,17,21,37,0, tzinfo=dt.timezone.utc)
T0=NOW-dt.timedelta(hours=3)

def parse(q):
    if not q: return None
    q=q.replace('Z','+00:00')
    try: return dt.datetime.fromisoformat(q)
    except: return None

sess=defaultdict(lambda: {'recs':[], 'ua':''})
for line in open(F, encoding='utf-8', errors='replace'):
    line=line.strip()
    if not line: continue
    try: d=json.loads(line)
    except: continue
    amb=d.get('ambiente',{}) or {}
    ua=amb.get('ua') or d.get('_ua') or ''
    tq=parse(amb.get('quando')); ms=amb.get('ms_desde_abertura')
    t=tq+dt.timedelta(milliseconds=ms) if (tq and ms is not None) else parse(d.get('_servidor_quando'))
    if t is None: continue
    s=d.get('sessao') or '?'
    r=sess[s]; r['ua']=r['ua'] or ua
    r['recs'].append({'t':t,'d':d})

ids=[]
for s,r in sess.items():
    if 'Macintosh' in r['ua'] or 'iPhone' in r['ua']:
        r['recs'].sort(key=lambda x:x['t'])
        if r['recs'][-1]['t']>=T0: ids.append(s)
ids.sort(key=lambda s: sess[s]['recs'][0]['t'])

# versoes.json atual
vs=json.load(open(VJ))
print("=== VERSOES.JSON (atual) ===")
print(json.dumps({k:v for k,v in vs.items() if k!='arquivos'}, ensure_ascii=False)[:400])
cur=vs.get('arquivos') or {}

for s in ids:
    r=sess[s]; recs=r['recs']
    a=recs[0]['t']; b=recs[-1]['t']
    amb0=recs[0]['d'].get('ambiente',{})
    print("\n"+"="*78)
    print(f"SESSAO {s}  ua={r['ua'][:88]}")
    print(f"  abre {a.isoformat()}  ultima {b.isoformat()}  dur={(b-a).total_seconds():.0f}s  recs={len(recs)}")
    envs=sorted(set(x['d'].get('enviados') for x in recs if isinstance(x['d'].get('enviados'),int)))
    print(f"  tela={amb0.get('tela')} janela={amb0.get('janela')} ip={recs[0]['d'].get('_ip')} url={amb0.get('url')} enviados={envs[:3]}..{envs[-1] if envs else ''}")
    # gaps
    gaps=[]
    for i in range(1,len(recs)):
        g=(recs[i]['t']-recs[i-1]['t']).total_seconds()
        if g>4: gaps.append((round((recs[i-1]['t']-a).total_seconds(),1), round(g,1)))
    print(f"  BURACOS>4s ({len(gaps)}): {gaps}")
    # scripts / globais / build from all records
    scr=set(); glo=set(); bld=set(); telas=[]; evs=[]
    for x in recs:
        for L in (x['d'].get('linhas') or []):
            if '[scripts]' in L: scr.add(L.split('[scripts]')[1].strip())
            if '[globais]' in L: glo.add(L.split('[globais]')[1].strip())
            if '[build]' in L: bld.add(L.split('[build]',1)[1].strip())
            if '[tela]' in L: telas.append((round((x['t']-a).total_seconds(),1), L))
            if any(k in L for k in ('[pointerdown]','[click]','[touchstart]','[toque]','[tecla]')):
                evs.append((round((x['t']-a).total_seconds(),1), L))
    print("  SCRIPTS:", ' || '.join(sorted(scr)) if scr else '(nenhum)')
    print("  GLOBAIS:", ' || '.join(sorted(glo)) if glo else '(nenhum)')
    print("  TELAS:", [t[1].replace('[tela]','').strip() for t in telas[-8:]])
    print("  ULTIMOS EVENTOS:")
    for t,L in evs[-5:]:
        print(f"    +{t}s {L[:190]}")
    # build compare
    rep=None
    if bld:
        try: rep=json.loads(sorted(bld)[-1])
        except: pass
    if rep:
        ra=rep.get('arquivos',{})
        print(f"  BUILD REPORTADO gerado={rep.get('gerado')} n={len(ra)}")
        print(f"  BUILD ATUAL      gerado={vs.get('gerado')} n={len(cur)}")
        diff={k:(ra.get(k),cur.get(k)) for k in set(ra)|set(cur) if ra.get(k)!=cur.get(k)}
        print(f"  DIVERGENTES: {diff if diff else 'nenhum (identico)'}")
    else:
        print("  BUILD REPORTADO: ausente (nao chegou a logar [build])")
print("\n=== fim ===")
