import json, glob, datetime, collections

CUT = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)
files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
print("janela desde (UTC):", CUT.isoformat())

sessoes = collections.OrderedDict()
for f in files:
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except: continue
        ua = (r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        t = r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
        if not t: continue
        try:
            ts = datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
        except Exception: continue
        if ts < CUT: continue
        sid = r.get('sessao')
        sessoes.setdefault(sid, {'ua':ua,'tipo':r.get('tipo'),'ip':r.get('_ip'),'batidas':[]}).setdefault('batidas',[]).append((ts,r))

print("sessoes encontradas:", len(sessoes))
for sid, s in sessoes.items():
    b = sorted(s['batidas'], key=lambda x:x[0])
    print("\n====", sid, "tipo:", s['tipo'], "ip:", s['ip'], "n:", len(b))
    print("UA:", s['ua'][:120])
    print("primeira:", b[0][0].isoformat(), "ultima:", b[-1][0].isoformat())
    ms = [x[1].get('ms_desde_abertura') for x in b if isinstance(x[1].get('ms_desde_abertura'),int)]
    if ms: print("ms_desde_abertura min/max:", min(ms), max(ms))
    # buracos
    buracos=[]
    for i in range(1,len(b)):
        d=(b[i][0]-b[i-1][0]).total_seconds()
        if d>4: buracos.append((d, b[i-1][0].isoformat(), b[i][0].isoformat(), b[i][1].get('ms_desde_abertura')))
    print("buracos>4s:", buracos[:12])
    # scripts/globais
    for ts,r in b:
        for l in r.get('linhas') or []:
            if '[scripts]' in l or '[globais]' in l:
                print("  ", ts.isoformat(), l[:300]); 
    # eventos (ultimos 5)
    evs=[]
    for ts,r in b:
        for l in r.get('linhas') or []:
            s2=str(l)
            if any(k in s2 for k in ['[clique]','[toque]','[tela]','[TRAVA]','[erro]','[erro-js]','[build]','[fim]','[fecha]','[visib']):
                evs.append((ts.isoformat(), s2[:400]))
    print("  -- ultimos 8 eventos:")
    for e in evs[-8:]: print("    ", e[0], e[1])
