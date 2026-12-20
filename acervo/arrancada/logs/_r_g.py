import json,datetime as dt,collections
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
S=collections.defaultdict(list)
for l in open(P):
    d=json.loads(l); S[d['sessao']].append(d)
def brt(s):
    d=dt.datetime.fromisoformat(s.replace('Z','+00:00')); return (d-dt.timedelta(hours=3)).strftime('%H:%M:%S')
for sid in ['smwl0dq8j9m6vo','smwl0bkk9hh8sv','smwl05sac1ht0z','smwl02oeehiafe','smwkzzrysywaaz','smwkzvbfccnl26','smwkzrxp18pwr6','smwkzt5iv61zy1','smwl01yusaj03o','smwl0bkk9hh8sv']:
    v=sorted(S[sid],key=lambda x:x['_servidor_quando'])
    b=sorted([(x['ms_desde_abertura'],x) for x in v if x.get('tipo')=='batida' and x.get('ms_desde_abertura') is not None],key=lambda t:t[0])
    g=[(round(b[i-1][0]/1000,1),round(b[i][0]/1000,1),round((b[i][0]-b[i-1][0])/1000,1)) for i in range(1,len(b)) if b[i][0]-b[i-1][0]>4000]
    gs=sorted(g,key=lambda t:-t[2])[:4]
    lastms=b[-1][0]/1000 if b else 0
    print('='*90)
    print(sid,'srv_ini',v[0]['_servidor_quando'][11:19],'BRT',brt(v[0]['_servidor_quando']),'->',brt(v[-1]['_servidor_quando']),
          'dur=%.1fs'%lastms,'beats=%d (esperado %d)'%(len(b),int(lastms/2)),'buracos>4s=%d soma=%.0fs'%(len(g),sum(x[2] for x in g)),
          'maiores=',gs)
    if b: print('  ultimo beat em +%.1fs ; intervalo desde o 1o', )
    # eventos finais
    ev=[( x.get('ms_desde_abertura'),str(ln)) for x in v for ln in (x.get('linhas') or [])]
    seen=[]
    for ms,s in ev:
        if not seen or seen[-1][1]!=s: seen.append((ms,s))
    print('  ultimos 5 distintos:')
    for ms,s in seen[-5:]: print('    +%.0fs'%(ms/1000) if ms else '   ?', s[:150])
    tipos=collections.Counter(x['tipo'] for x in v); print('  tipos:',dict(tipos))
