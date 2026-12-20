import json,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
S=collections.defaultdict(list)
for l in open(P):
    d=json.loads(l); S[d['sessao']].append(d)
def gaps(sid):
    v=[x for x in S[sid] if x.get('tipo')=='batida' and x.get('ms_desde_abertura') is not None]
    v.sort(key=lambda x:x['ms_desde_abertura'])
    out=[]
    for i in range(1,len(v)):
        a,b=v[i-1]['ms_desde_abertura']/1000, v[i]['ms_desde_abertura']/1000
        if b-a>4.0: out.append((round(a,2),round(b,2),round(b-a,2), v[i]['_servidor_quando'][11:19]))
    tot=sum(o[2] for o in out)
    return out,tot,v
for sid in ['smwl0dq8j9m6vo','smwl05sac1ht0z','smwl02oeehiafe','smwkzvbfccnl26','smwl0bkk9hh8sv','smwkzzrysywaaz','smwkzrxp18pwr6','smwl01yusaj03o']:
    o,tot,v=gaps(sid)
    print(f'== {sid} beats={len(v)} gaps>4s={len(o)} soma={tot:.0f}s max={max(o)[2] if o else 0}')
    print('   ', [(a,b,c) for a,b,c,_ in o][:20])
    if o: print('    apos o clique final/ultimos:', [(a,b,c,t) for a,b,c,t in o[-5:]])
