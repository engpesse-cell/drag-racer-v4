import json, glob, datetime

CUT = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)
rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        try: r=json.loads(line)
        except: continue
        ua = (r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        t = r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
        ts = datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
        if ts>=CUT: rows.append((ts,r))
rows.sort(key=lambda x:x[0])

atual = json.load(open('/root/arrancada/versoes.json'))
print("versoes.json gerado:", atual['gerado'])

# agrupar por sessao (sem-id vira 'abertura sem id')
grupos={}
for ts,r in rows:
    k = r.get('sessao')
    grupos.setdefault(k,[]).append((ts,r))

for k,v in grupos.items():
    print("\n## sessao", k, "n=",len(v))
    print("   primeira:", v[0][0].strftime('%H:%M:%S'), "ultima:", v[-1][0].strftime('%H:%M:%S'),
          "duracao_batidas: %.1fs" % (v[-1][0]-v[0][0]).total_seconds())
    for i in range(1,len(v)):
        d=(v[i][0]-v[i-1][0]).total_seconds()
        flag = "  <== BURACO" if d>4 else ""
        print("   gap %s -> %s = %.2fs%s" % (v[i-1][0].strftime('%H:%M:%S.%f')[:12], v[i][0].strftime('%H:%M:%S.%f')[:12], d, flag))
    # build reportado
    for ts,r in v:
        for l in r.get('linhas') or []:
            if '[build]' in str(l):
                b=json.loads(str(l).split('[build] ',1)[1])
                print("   build reportado pelo navegador:", b['gerado'])
                difs=[]
                for nome,h in b['arquivos'].items():
                    cur=atual['arquivos'].get(nome)
                    if cur!=h: difs.append(f"{nome}: reportado {h} != atual {cur}")
                falta=[n for n in atual['arquivos'] if n not in b['arquivos']]
                print("   DIFFS:", difs if difs else "nenhum")
                print("   faltando no reportado:", falta)
                break
