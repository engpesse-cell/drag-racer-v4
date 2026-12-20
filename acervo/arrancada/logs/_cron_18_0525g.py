import json, glob, subprocess, datetime

vivo=json.load(open('/root/arrancada/versoes.json'))
print("VIVO gerado:", vivo['gerado'], "| arquivos:", len(vivo['arquivos']))

# pegadinha: versoes.json 'gerado' pode estar em CET. hora do servidor agora:
print("agora UTC:", subprocess.run(['date','-u','+%FT%T'],capture_output=True,text=True).stdout.strip())

achado=None
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        if '[build]' not in line: continue
        try: d=json.loads(line)
        except: continue
        u=(d.get('_ua') or '')
        if 'Macintosh' not in u: continue
        for L in (d.get('linhas') or []):
            if '[build]' in str(L):
                txt=str(L).split('[build] ',1)[1]
                try: b=json.loads(txt)
                except Exception as e: print("parse fail",e); continue
                achado=(d.get('sessao'), d.get('_servidor_quando'), b)
print("\nREPORTADO pelo navegador do dono (ultima ocorrencia):")
if achado:
    s,q,b=achado
    print("  sessao:",s,"| batida:",q,"| gerado:",b['gerado'],"| arquivos:",len(b['arquivos']))
    difs=[(k, b['arquivos'].get(k), vivo['arquivos'].get(k)) for k in set(b['arquivos'])|set(vivo['arquivos']) if b['arquivos'].get(k)!=vivo['arquivos'].get(k)]
    print("  DIFERENCAS vs vivo:", difs if difs else "NENHUMA - build identico")
