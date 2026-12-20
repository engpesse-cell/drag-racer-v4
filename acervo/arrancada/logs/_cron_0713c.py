import json, glob, datetime as dt

def pz(s):
    if not s: return None
    try: return dt.datetime.fromisoformat(s.replace('Z','+00:00'))
    except: return None

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f):
        ln=ln.strip()
        if not ln: continue
        try: d=json.loads(ln)
        except: continue
        amb=d.get('ambiente') or {}
        ua=amb.get('ua') or d.get('_ua') or ''
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        t=pz(amb.get('quando')) or pz(d.get('_servidor_quando'))
        rows.append((t,f,d))

rows.sort(key=lambda r: (r[0] or dt.datetime.min.replace(tzinfo=dt.timezone.utc)))
# só sessoes com atividade >= 01:00Z (para contexto do dono hoje)
corte=dt.datetime(2026,11,18,1,0,0,tzinfo=dt.timezone.utc)
for t,f,d in rows:
    if not t or t < corte: continue
    amb=d.get('ambiente') or {}
    print('='*100)
    print('SESSAO:', d.get('sessao'), '| tipo:', d.get('tipo'), '| motivo:', d.get('motivo'))
    print('srv:', d.get('_servidor_quando'), '| cli quando:', amb.get('quando'), '| ms_desde_abertura:', d.get('ms_desde_abertura'), '| enviados:', d.get('enviados'))
    print('ua:', (amb.get('ua') or d.get('_ua') or '')[:90])
    print('plataforma:', amb.get('plataforma'), '| tela:', amb.get('tela'), '| dpr:', amb.get('dpr'), '| url:', amb.get('url'))
    extra={k:v for k,v in d.items() if k not in ('sessao','tipo','motivo','ambiente','_servidor_quando','_ua','linhas')}
    print('extra:', json.dumps(extra,ensure_ascii=False)[:400])
    for i,l in enumerate(d.get('linhas') or []):
        print(f'   [{i:02d}] {l}')
