import json, datetime, re

def ts(d):
    s=d.get('quando') or d.get('_servidor_quando')
    s=s.replace('Z','').split('+')[0]
    if '.' in s:
        a,b=s.split('.'); s=a+'.'+(b+'000000')[:6]
    return datetime.datetime.fromisoformat(s)

T='smwkh4hwv9n8pe'
beats=[]
for line in open('/root/arrancada/logs/acessos-2026-11-17.jsonl',errors='replace'):
    line=line.strip()
    if not line: continue
    d=json.loads(line)
    if d.get('sessao')==T:
        d['_t']=ts(d); beats.append(d)
beats.sort(key=lambda x:x['_t'])
t0=beats[0]['_t']

# eventos unicos (ms -> linha)
ev={}
for b in beats:
    for l in (b.get('linhas') or []):
        m=re.match(r'\+(\d+)ms\s*(.*)',l)
        if m: ev[int(m.group(1))]=m.group(2)
ms_sorted=sorted(ev)

print('abertura',t0.strftime('%H:%M:%S'),'UTC | ultima batida',beats[-1]['_t'].strftime('%H:%M:%S'),'ms',beats[-1]['ms_desde_abertura'])
print('\nBURACOS DE BATIDA (>4s) e eventos em volta:')
for a,b in zip(beats,beats[1:]):
    g=(b['_t']-a['_t']).total_seconds()
    if g>4:
        msa,msb=a.get('ms_desde_abertura'),b.get('ms_desde_abertura')
        prev=[k for k in ms_sorted if k<=msa][-1]
        nxt=[k for k in ms_sorted if k>=msb]
        print(f'  parede {g:.1f}s | ms {msa}->{msb} (delta {(msb-msa)/1000:.1f}s) | ultimo evento +{prev}ms: {ev[prev][:110]}')
        print(f'      proximo evento: '+(f'+{nxt[0]}ms: {ev[nxt[0]][:110]}' if nxt else 'NENHUM (morreu)'))

print('\nULTIMOS 10 EVENTOS:')
for k in ms_sorted[-10:]:
    print(f'  +{k}ms  {ev[k][:160]}')

# eventos por faixa de 20s para ver atividade
print('\nATIVIDADE (eventos por faixa de 20s):')
import collections
c=collections.Counter(k//20000*20 for k in ms_sorted)
for k in sorted(c): print(f'  +{k:>4}s..+{k+20}s: {c[k]}')
