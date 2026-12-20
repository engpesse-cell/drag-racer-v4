import json, glob, datetime, collections

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for line in open(f, encoding='utf-8', errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        rows.append(d)
def ua(r): return (r.get('_ua') or (r.get('ambiente') or {}).get('ua') or '')
def ts(r):
    t=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(t.replace('Z','+00:00'))
    except: return None
def linhas(r): return r.get('linhas') or []

alvo=['smwlhn5cdeomyv','smwll2fj8x4whu','smwlf1nxmnjjrs','smwldt0gvluc58']
for s in alvo:
    evs=[r for r in rows if r.get('sessao')==s]
    if not evs: print(s,"(nada)"); continue
    evs.sort(key=lambda r: ts(r))
    print("="*72)
    print(f"SESSAO {s} | {ts(evs[0]).isoformat()} -> {ts(evs[-1]).isoformat()} | {len(evs)} linhas")
    print("UA:", ua(evs[0]))
    amb=evs[0].get('ambiente') or {}
    print("ambiente:", json.dumps(amb, ensure_ascii=False)[:300])
    print("ip:", evs[0].get('_ip'), "| ref:", evs[0].get('_referer'))
    for r in evs:
        print(f"\n  [{ts(r).isoformat()}] {r.get('tipo')}/{r.get('motivo')} ms={r.get('ms_desde_abertura')} n_linhas={len(linhas(r))}")
        for L in linhas(r):
            print("    ", str(L)[:260])
