import json, glob, hashlib, os, re
from datetime import datetime, timezone

# 1) sem-id raw lines
print("=== SEM-ID RAW (primeiras 3) ===")
n=0
for ln in open('/root/arrancada/logs/acessos-2026-11-17.jsonl', encoding='utf-8'):
    d=json.loads(ln)
    if d.get('sessao')=='sem-id':
        print(json.dumps({k:d.get(k) for k in ('sessao','tipo','motivo','ms_desde_abertura','enviados','ambiente','linhas','_servidor_quando','_ip','_referer')}, ensure_ascii=False)[:600])
        n+=1
        if n>=3: break

# 2) build reportado vs versoes.json
print("\n=== BUILD: log vs versoes.json ===")
v=json.load(open('/root/arrancada/versoes.json'))
vistos={}
for ln in open('/root/arrancada/logs/acessos-2026-11-17.jsonl', encoding='utf-8'):
    d=json.loads(ln)
    for l in (d.get('linhas') or []):
        if '[build]' in l:
            js=l.split('[build]',1)[1].strip()
            try: b=json.loads(js)
            except Exception:
                m=re.search(r'\{.*\}', js)
                b=json.loads(m.group(0)) if m else None
            if b:
                vistos[json.dumps(b.get('arquivos'), sort_keys=True)]=b.get('gerado')
print("builds distintos vistos no browser:", len(vistos))
for k,g in vistos.items():
    arq=json.loads(k)
    print(" gerado:", g, "n_arquivos:", len(arq))
    igual = arq==v['arquivos']
    print(" igual ao versoes.json atual:", igual)
    if not igual:
        so_b = set(arq)-set(v['arquivos'])
        so_v = set(v['arquivos'])-set(arq)
        dif = {f:(v['arquivos'][f],arq[f]) for f in set(arq)&set(v['arquivos']) if arq[f]!=v['arquivos'][f]}
        print("  só no browser:", so_b)
        print("  só no versoes.json:", so_v)
        print("  hash diferente:", dif)

# 3) arquivos em disco vs versoes.json
print("\n=== DISCO ===")
base='/root/arrancada'
for f in sorted(v['arquivos']):
    for cand in (os.path.join(base,f), os.path.join(base,'public',f), os.path.join(base,'dist',f)):
        if os.path.exists(cand):
            h=hashlib.md5(open(cand,'rb').read()).hexdigest()[:8]
            mt=datetime.fromtimestamp(os.path.getmtime(cand)).isoformat()
            flag='' if h==v['arquivos'][f] else '  <<< DIVERGE'
            print(f"{f:22} {cand:46} disco={h} versoes={v['arquivos'][f]} mtime={mt}{flag}")
            break
    else:
        print(f"{f:22} NAO ENCONTRADO no disco")

# 4) arquivos .js na raiz que NAO estao no versoes.json
print("\n=== JS na raiz fora do versoes.json ===")
try:
    for f in sorted(os.listdir(base)):
        if f.endswith('.js') and f not in v['arquivos']:
            p=os.path.join(base,f)
            print(f, datetime.fromtimestamp(os.path.getmtime(p)).isoformat(), hashlib.md5(open(p,'rb').read()).hexdigest()[:8])
except Exception as e:
    print(e)
