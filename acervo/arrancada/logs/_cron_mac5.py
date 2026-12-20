import json, datetime, re

def ts(d):
    s=d.get('quando') or d.get('_servidor_quando')
    s=s.replace('Z','').split('+')[0]
    if '.' in s:
        a,b=s.split('.'); s=a+'.'+(b+'000000')[:6]
    return datetime.datetime.fromisoformat(s)

TARGETS=['smwkh31lwk600u','smwkh4hwv9n8pe']
sess={k:[] for k in TARGETS}
for line in open('/root/arrancada/logs/acessos-2026-11-17.jsonl',errors='replace'):
    line=line.strip()
    if not line: continue
    d=json.loads(line)
    if d.get('sessao') in sess:
        d['_t']=ts(d); sess[d['sessao']].append(d)

for s in TARGETS:
    evs=sorted(sess[s],key=lambda x:x['_t'])
    last=evs[-1]
    ls=[]
    for l in (last.get('linhas') or []):
        if isinstance(l,str) and l not in ls: ls.append(l)
    print('\n'+'='*74); print('SESSAO',s)
    print('  ULTIMAS 8 LINHAS DO ULTIMO ENVIO:')
    for l in ls[-8:]: print('   >',l[:210])
    print('  erros/promises/console em toda a sessao:')
    all_ls=[]
    for e in evs:
        for l in (e.get('linhas') or []):
            if isinstance(l,str) and l not in all_ls: all_ls.append(l)
    for l in all_ls:
        c=re.sub(r'^\+\d+ms\s*','',l)
        if c.startswith('[promise]') or c.startswith('[console') or 'erro' in c.lower() or 'falhou' in c.lower() or 'TRAVA' in c:
            print('    ',l[:180])
