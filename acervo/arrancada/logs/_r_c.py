import json,re,collections,datetime as dt
P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
def pt(s):
    s=s.replace('Z','+00:00'); d=dt.datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
S=collections.defaultdict(list)
for l in open(P):
    d=json.loads(l)
    S[d['sessao']].append(d)

def real(v):
    a=(v[0].get('ambiente') or {})
    return a.get('plataforma')=='MacIntel' and a.get('idioma')=='pt-BR' and 'Macintosh' in (v[0].get('_ua') or '')

def sess(sid):
    v=[x for x in S[sid]]
    v.sort(key=lambda x:x.get('_servidor_quando'))
    cq=[pt(x['ambiente']['quando']) for x in v if x.get('ambiente',{}).get('quando')]
    beats=[(x.get('ms_desde_abertura'),x) for x in v if x.get('tipo')=='batida' and x.get('ms_desde_abertura') is not None]
    beats.sort(key=lambda t:t[0])
    gaps=[]
    for i in range(1,len(beats)):
        dms=beats[i][0]-beats[i-1][0]
        if dms>4000: gaps.append((beats[i-1][0]/1000,beats[i][0]/1000,dms/1000))
    def first(tag):
        for x in v:
            for ln in (x.get('linhas') or []):
                if tag in str(ln): return ln
        return None
    last5=[]
    for x in reversed(v):
        for ln in reversed(x.get('linhas') or []):
            s=str(ln)
            if re.search(r'\[(pointerdown|touchend|click|tela|erro|promise)\]',s):
                last5.append(s)
        if len(last5)>=5: break
    return dict(sid=sid,start=cq[0] if cq else None,end=cq[-1] if cq else None,
                beats=len(beats),maxms=max(b[0] for b in beats) if beats else 0,
                gaps=gaps,scripts=first('[scripts]'),globais=first('[globais]'),
                build=first('[build]'),last5=list(reversed(last5[:5])))

order=[s for s,v in S.items() if real(v) and max(x['_servidor_quando'] for x in v)>='2026-11-17T16:01:31']
order.sort(key=lambda s:min(x['_servidor_quando'] for x in S[s]))
for s in order:
    r=sess(s)
    a=(S[s][0].get('ambiente') or {})
    print('='*100)
    print(r['sid'], 'abertura(cliente',a.get('quando'),') 1a batida',r['start'],'ultima',r['end'],
          'dur=%.0fs'%((r['end']-r['start']).total_seconds() if r['start'] and r['end'] else 0),
          'beats=%d'%r['beats'],'max_ms=%d'%r['maxms'])
    print(' GAPS>4s:',r['gaps'][:12], ('... total %d'%len(r['gaps'])) if len(r['gaps'])>12 else '')
    print(' SCRIPTS:',r['scripts'])
    print(' GLOBAIS:',r['globais'])
    b=r['build']
    print(' BUILD reportado:', b[:300] if b else None)
    print(' ULTIMOS EVENTOS:')
    for e in r['last5']: print('   ',e[:260])
