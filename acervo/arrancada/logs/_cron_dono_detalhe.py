import json, glob
from datetime import datetime, timezone, timedelta

FILES = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
AGORA = datetime.now(timezone.utc)
CORTE = AGORA - timedelta(hours=3)

def ts(d):
    for key in ('_servidor_quando',):
        q = d.get(key)
        if q:
            try: return datetime.fromisoformat(q.replace('Z','+00:00')).astimezone(timezone.utc)
            except Exception: pass
    q = (d.get('ambiente') or {}).get('quando')
    if q:
        try: return datetime.fromisoformat(q.replace('Z','+00:00')).astimezone(timezone.utc)
        except Exception: pass
    return None

def is_owner(d):
    u = (d.get('_ua') or '') + ' | ' + ((d.get('ambiente') or {}).get('ua') or '')
    return 'Macintosh' in u or 'iPhone' in u

sessoes = {}
for fp in FILES:
    with open(fp, errors='replace') as f:
        for line in f:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            t=ts(d)
            if t is None or t < CORTE: continue
            if not is_owner(d): continue
            sessoes.setdefault(d.get('sessao') or '(sem-sessao)', []).append((t,d))

for s, evs in sorted(sessoes.items(), key=lambda kv: kv[1][0][0]):
    evs.sort(key=lambda x: x[0])
    t0 = evs[0][0]
    print("="*100)
    print(f"SESSAO {s}  |  {len(evs)} linhas  |  inicio(UTC) {t0.isoformat()}")
    print(f"Brasilia: {(t0 - timedelta(hours=3)).strftime('%H:%M:%S')}  |  CET: {(t0 + timedelta(hours=1)).strftime('%H:%M:%S')}")
    prev=None
    for t,d in evs:
        rel = (t-t0).total_seconds()
        gap = '' if prev is None else f"  [gap {(t-prev).total_seconds():.1f}s]"
        amb = d.get('ambiente') or {}
        print(f"\n--- +{rel:.1f}s  ({t.isoformat()})  tipo={d.get('tipo')}{gap}")
        print(f"    ip={d.get('_ip')}  ref={d.get('_referer')}")
        print(f"    ua={d.get('_ua')}")
        if amb:
            print(f"    amb.quando={amb.get('quando')} url={amb.get('url')} plataforma={amb.get('plataforma')} tela={amb.get('tela')} janela={amb.get('janela')} dpr={amb.get('dpr')} toque={amb.get('toque')} mem={amb.get('memoria')} idioma={amb.get('idioma')}")
        for k,v in d.items():
            if k in ('sessao','tipo','ambiente','_servidor_quando','_ip','_ua','_referer'): continue
            print(f"    {k} = {json.dumps(v, ensure_ascii=False)[:3000]}")
        ln = d.get('linhas')
        if ln:
            print(f"    linhas ({len(ln)}):")
            for x in ln:
                print(f"      {x}")
        prev=t
    dur=(evs[-1][0]-t0).total_seconds()
    print(f"\n>>> DURACAO: {dur:.1f}s")
