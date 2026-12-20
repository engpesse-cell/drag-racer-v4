import json, datetime, re
from collections import OrderedDict

P='/root/arrancada/logs/acessos-2026-11-17.jsonl'
rows=[]
for ln in open(P,encoding='utf-8',errors='replace'):
    ln=ln.strip()
    if not ln: continue
    try: rows.append(json.loads(ln))
    except: pass

def ts(r):
    s=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except: return None

def ua(r): return r.get('_ua') or (r.get('ambiente') or {}).get('ua') or ''
def own(r):
    u=ua(r).lower(); return 'macintosh' in u or 'iphone' in u

pairs=[(ts(r),r) for r in rows]; pairs=[(t,r) for t,r in pairs if t]; pairs.sort(key=lambda x:x[0])
now=pairs[-1][0]; corte=now-datetime.timedelta(hours=3)
print('AGORA(UTC)=%s | corte=%s | agora BR=%s'%(now.strftime('%H:%M:%S'),corte.strftime('%H:%M:%S'),
      now.astimezone(datetime.timezone(datetime.timedelta(hours=-3))).strftime('%H:%M:%S')))

S=OrderedDict()
for t,r in pairs:
    if t<corte or not own(r): continue
    S.setdefault(r.get('sessao') or 'sem-id',[]).append((t,r))

print('SESSOES_DONO=%d'%len(S))
for i,(sid,lst) in enumerate(S.items(),1):
    t0,t1=lst[0][0],lst[-1][0]
    dur=(t1-t0).total_seconds()
    dev='iPhone' if 'iphone' in ua(lst[0][1]).lower() else 'Mac'
    # url/tele
    url=''; tela=''
    for t,r in lst:
        a=r.get('ambiente') or {}
        if a.get('url'): url=a.get('url'); tela='%s/%s'%(a.get('tela'),a.get('janela')); break
    # gaps na linha do tempo de batidas (delta servidor)
    gaps=[]
    for k in range(1,len(lst)):
        d=(lst[k][0]-lst[k-1][0]).total_seconds()
        if d>4: gaps.append((lst[k-1][1].get('ms_desde_abertura'), lst[k][1].get('ms_desde_abertura'), round(d,1)))
    maxgap=max([g[2] for g in gaps], default=0.0)
    three=''; scr=''
    for t,r in lst:
        for L in (r.get('linhas') or []):
            if not three and '[globais]' in L: three=L.replace('[globais]','').strip()
            if not scr and '[scripts]' in L: scr=L.replace('[scripts]','').strip()
    # eventos (cliques/telas/touch) nao-TRAVA, ultimos 5
    ev=[]
    for t,r in lst:
        for L in (r.get('linhas') or []):
            if '[TRAVA]' in L: continue
            if re.search(r'\[(click|touchend|pointerdown|tela|erro|init|tempo|build|visib|foco|blur)', L):
                m=re.match(r'\+(\d+)ms',L)
                ev.append((int(m.group(1)) if m else -1, L))
    ev.sort(key=lambda x:x[0])
    print('\n--- #%02d %s %s  %s -> %s  dur=%.0fs  batidas=%d  maxgap=%.1fs  ngaps>4s=%d'%(
        i,sid,dev,t0.strftime('%H:%M:%S'),t1.strftime('%H:%M:%S'),dur,len(lst),maxgap,len(gaps)))
    print('   url=%s tela=%s'%(url,tela))
    print('   ul_motivo=%s  ms=%s->%s'%(lst[-1][1].get('motivo'),lst[0][1].get('ms_desde_abertura'),lst[-1][1].get('ms_desde_abertura')))
    if scr: print('   scripts=%s'%scr[:200])
    if three: print('   globais=%s'%three[:120])
    if gaps:
        g5=sorted(gaps,key=lambda x:-x[2])[:6]
        print('   buracos(maiores)=%s'%g5)
    print('   ultimos eventos:')
    for ms,L in ev[-5:]:
        print('     %s'%L[:230])
