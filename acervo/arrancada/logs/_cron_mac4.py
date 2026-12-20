import json, datetime, re

def ts(d):
    s=d.get('quando') or d.get('_servidor_quando')
    if not s: return None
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
    ls=[l for l in (last.get('linhas') or []) if isinstance(l,str)]
    # dedup preservando ordem
    out=[]; seenset=set()
    for l in ls:
        if l in seenset: continue
        seenset.add(l); out.append(l)
    print('\n'+'='*74)
    print('SESSAO',s,'| abertura',evs[0]['_t'].strftime('%H:%M:%S'),'UTC | ultima batida',last['_t'].strftime('%H:%M:%S'),'| ms',last.get('ms_desde_abertura'),'| enviados',last.get('enviados'))
    print('linhas unicas no ultimo envio:',len(out),'de',len(ls))
    for l in out: print('  ',l[:210])
    # ms dos eventos-chave
    print('  --- eventos (ms) ---')
    for l in out:
        m=re.match(r'\+(\d+)ms\s*(.*)',l)
        if m:
            ms=int(m.group(1)); core=m.group(2)
            if core.startswith('[scripts]') or core.startswith('[globais]') or core.startswith('[build]'):
                print(f'   {ms:>7}ms  {core[:120]}')
