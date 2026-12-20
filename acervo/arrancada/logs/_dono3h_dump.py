import json, glob
from datetime import datetime, timedelta, timezone

now = datetime.now(timezone.utc)
cut = now - timedelta(hours=3)
rows = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            line=line.strip()
            if not line: continue
            try: o=json.loads(line)
            except: continue
            ts=o.get('_servidor_quando')
            if not ts: continue
            try: t=datetime.fromisoformat(ts.replace('Z','+00:00'))
            except: continue
            if t<cut: continue
            ua=(o.get('_ua') or (o.get('ambiente') or {}).get('ua') or '')
            if 'Macintosh' in ua or 'iPhone' in ua:
                rows.append((t,o))
rows.sort(key=lambda r:r[0])
for t,o in rows:
    print("="*100)
    print("T", t.isoformat(), "sessao", o.get('sessao'), "tipo", o.get('tipo'), "motivo", o.get('motivo'), "ms", o.get('ms_desde_abertura'))
    amb=o.get('ambiente') or {}
    if amb: print("  amb:", json.dumps({k:amb.get(k) for k in ('quando','url','plataforma','tela','dpr','idioma')}, ensure_ascii=False))
    print("  ip:", o.get('_ip'), "ref:", str(o.get('_referer'))[:70])
    for k in o:
        if k in ('sessao','tipo','motivo','ms_desde_abertura','ambiente','_servidor_quando','_ip','_ua','_referer','enviados'): continue
        v=o[k]
        if isinstance(v,(list,dict)):
            print(f"  {k}: {json.dumps(v, ensure_ascii=False)[:3000]}")
        else:
            print(f"  {k}: {str(v)[:400]}")
