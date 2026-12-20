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

atual=json.load(open('/root/arrancada/versoes.json'))

for s in TARGETS:
    evs=sorted(sess[s],key=lambda x:x['_t']); t0=evs[0]['_t']
    ls=[l for x in evs for l in (x.get('linhas') or []) if isinstance(l,str)]
    print('\n'+'='*72); print('SESSAO',s,'| abertura',t0.strftime('%H:%M:%S'),'UTC')
    def first(pat):
        for l in ls:
            if re.sub(r'^\+\d+ms\s*','',l).startswith(pat): return l
    for pat in ('[scripts]','[globais]','[build]','[tempo]','[init]','[abertura]','[diag]'):
        f=first(pat)
        if f: print(' ',f[:900])
    b=first('[build]')
    if b:
        rep=json.loads(re.sub(r'^\+\d+ms\s*','',b)[len('[build]'):].strip())
        print('  BUILD REPORTADO gerado:',rep['gerado'])
        diffs={k:(rep['arquivos'].get(k),atual['arquivos'].get(k)) for k in set(list(rep['arquivos'])+list(atual['arquivos'])) if rep['arquivos'].get(k)!=atual['arquivos'].get(k)}
        print('  DIFF vs versoes.json atual:',diffs if diffs else 'IDENTICO')
        print('  arquivos reportados:',len(rep['arquivos']),'| arquivos no versoes.json:',len(atual['arquivos']))
    # eventos com ms
    print('  eventos (linhas nao-batida) com ms:')
    for l in ls:
        core=re.sub(r'^\+\d+ms\s*','',l)
        if core.startswith('[scripts]') or core.startswith('[globais]') or core.startswith('[build]'): continue
        if 'TRAVA' in l: continue
        print('   ',l[:200])
    # TRAVA resumo
    trav=[l for l in ls if 'TRAVA' in l]
    if trav:
        print('  TRAVA:',len(trav),trav[:5])
