import json,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
S=collections.defaultdict(list)
for l in open(P):
    d=json.loads(l); S[d['sessao']].append(d)
def amb(v): return v[0].get('ambiente') or {}
def brt(s):
    d=dt.datetime.fromisoformat(s.replace('Z','+00:00'))
    return (d-dt.timedelta(hours=3)).strftime('%H:%M:%S')
def detail(sid):
    v=sorted(S[sid],key=lambda x:x['_servidor_quando'])
    b=[(x['ms_desde_abertura'],x) for x in v if x.get('tipo')=='batida' and x.get('ms_desde_abertura') is not None]
    b.sort(key=lambda t:t[0])
    g=[(round(b[i-1][0]/1000,1),round(b[i][0]/1000,1),round((b[i][0]-b[i-1][0])/1000,1)) for i in range(1,len(b)) if b[i][0]-b[i-1][0]>4000]
    ev=[str(ln) for x in v for ln in (x.get('linhas') or [])]
    return v,b,g,ev
emul=[s for s,v in S.items() if 'iPhone' in (v[0]['_ua'] or '') and max(x['_servidor_quando'] for x in v)>='2026-11-17T16:01:31']
print('EMULADAS iPhone-UA:',len(emul))
tots=[]
for s in sorted(emul,key=lambda s:min(x['_servidor_quando'] for x in S[s])):
    v,b,g,ev=detail(s)
    tots.append((brt(v[0]['_servidor_quando']),brt(v[-1]['_servidor_quando']),round((v[-1]['ms_desde_abertura'])/1000) if v[-1].get('ms_desde_abertura') else 0,len(b),len(g),[x[2] for x in g][:4]))
for t in tots: print(t)
print('\nscripts distintos emuladas:', set(ev for v,b,g,ev in [detail(s) for s in emul] if False) or '')
sc=collections.Counter()
for s in emul:
    for ln in detail(s)[3]:
        if '[scripts]' in ln: sc[ln.split(']',1)[1].strip()]+=1
print(dict(sc))
