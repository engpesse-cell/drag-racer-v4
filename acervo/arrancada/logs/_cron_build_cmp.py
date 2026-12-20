import json, glob, datetime
agora=datetime.datetime.now(datetime.timezone.utc); corte=agora-datetime.timedelta(hours=3)
regs=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except Exception: continue
        ts=d.get('_servidor_quando') or d.get('ambiente',{}).get('quando')
        try: d['_t']=datetime.datetime.fromisoformat(ts.replace('Z','+00:00'))
        except Exception: continue
        regs.append(d)
jan=[r for r in regs if r['_t']>=corte]
def ua(r): return r.get('_ua') or r.get('ambiente',{}).get('ua') or ''
donos=[r for r in jan if 'Macintosh' in ua(r) or 'iPhone' in ua(r)]
print("dono: janela 21:55->agora. primeiro:", min(r['_t'] for r in donos), "ultimo:", max(r['_t'] for r in donos))
print("UAs distintos do dono:")
for u in sorted({ua(r) for r in donos}): print("  ", u)
print("\nreferers dos registros do dono:")
for r in sorted(donos,key=lambda x:x['_t']):
    print(f"  {r['_t']:%H:%M:%S} {r.get('tipo'):18s} {str(r.get('sessao')):16s} ref={r.get('_referer')} ip={r.get('_ip')}")
print()
atual=json.load(open('/root/arrancada/versoes.json'))
print("versoes.json ATUAL gerado:", atual['gerado'])
for s in ('smwla0mq45wln6','smwlcpjppalmsj'):
    rs=[r for r in donos if r.get('sessao')==s]
    b=None
    for r in rs:
        for l in (r.get('linhas') or []):
            if '[build]' in l:
                b=l.split('[build]',1)[1].strip(); break
        if b: break
    print(f"\n--- {s} build reportado:")
    if not b: print("   (nenhum)"); continue
    rep=json.loads(b)
    print("   gerado:", rep['gerado'])
    print("   IGUAL ao atual?" , rep['arquivos']==atual['arquivos'])
    for k in sorted(set(rep['arquivos'])|set(atual['arquivos'])):
        a=rep['arquivos'].get(k); c=atual['arquivos'].get(k)
        if a!=c: print(f"   DIF {k}: reportado={a} atual={c}")
