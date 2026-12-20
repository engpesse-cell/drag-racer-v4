import json, glob, datetime

CUT = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3)
files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
rows=[]
for f in files:
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: r=json.loads(line)
        except: continue
        ua = (r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        t = r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
        ts = datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
        if ts < CUT: continue
        rows.append((ts,r))
rows.sort(key=lambda x:x[0])
print("total registros Macintosh/iPhone na janela:", len(rows))
for ts,r in rows:
    amb = r.get('ambiente') or {}
    print("\n----", ts.strftime('%Y-%m-%d %H:%M:%S'), "| sessao:", r.get('sessao'), "| tipo:", r.get('tipo'),
          "| motivo:", r.get('motivo'), "| ms:", r.get('ms_desde_abertura'), "| enviados:", r.get('enviados'))
    print("     url:", amb.get('url'), "| tela:", amb.get('tela'), "| janela:", amb.get('janela'), "| dpr:", amb.get('dpr'), "| idioma:", amb.get('idioma'), "| plataforma:", amb.get('plataforma'))
    ls = r.get('linhas') or []
    print("     linhas:", len(ls))
    for l in ls:
        print("       ", str(l)[:600])
