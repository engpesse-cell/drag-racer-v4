#!/usr/bin/env python3
import json, glob
from datetime import datetime, timezone, timedelta

AGORA = datetime.now(timezone.utc)
CORTE = AGORA - timedelta(hours=3)

def ts(s):
    try: return datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

def is_dono(ua):
    ua = ua or ''
    return ('Macintosh' in ua) or ('iPhone' in ua)

out=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            ua = d.get('_ua') or d.get('ambiente',{}).get('ua')
            if not is_dono(ua): continue
            t = ts(d.get('_servidor_quando'))
            if t is None or t < CORTE - timedelta(hours=2): continue
            out.append((t,d,ua))
out.sort(key=lambda x:x[0])

for t,d,ua in out:
    print("="*100)
    print("SERVIDOR:", t.isoformat(), "| tipo:", d.get('tipo'), "| sessao:", d.get('sessao'), "| motivo:", d.get('motivo'), "| ms_desde_abertura:", d.get('ms_desde_abertura'), "| enviados:", d.get('enviados'))
    amb = d.get('ambiente') or {}
    if amb:
        print("  ambiente:", {k:amb.get(k) for k in ('quando','url','plataforma','tela','janela','dpr','toque','memoria','idioma')})
    print("  IP:", d.get('_ip'), "| referer:", d.get('_referer'))
    print("  UA:", ua)
    print("  campos extras:", [k for k in d.keys() if k not in ('sessao','tipo','ambiente','linhas','_servidor_quando','_ip','_ua','_referer','motivo','ms_desde_abertura','enviados')])
    linhas = d.get('linhas') or []
    print("  linhas: n=%d" % len(linhas))
    for l in linhas:
        print("    ", l[:400])
