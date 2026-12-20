import json, glob
from datetime import datetime, timezone, timedelta

NOW = datetime.now(timezone.utc); CUT = NOW - timedelta(hours=3)
recs=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f,encoding='utf-8',errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: recs.append(json.loads(ln))
        except Exception: pass
def ts(r):
    s=r.get('_servidor_quando') or r.get('ambiente',{}).get('quando')
    return datetime.fromisoformat(s.replace('Z','+00:00')) if s else None
recs=[r for r in recs if ts(r)]; recs.sort(key=ts)
def owner(r):
    ua=(r.get('_ua') or r.get('ambiente',{}).get('ua') or '')
    return 'Macintosh' in ua or 'iPhone' in ua
own=[r for r in recs if owner(r) and ts(r)>=CUT]

# agrupa: abertura-principal inicia nova sessao; 'sem-id' e' sessao propria
grupos=[]
cur=None
for r in own:
    sid=r.get('sessao')
    if sid=='sem-id' or cur is None or sid!=cur[0]:
        cur=(sid,[r]); grupos.append(cur)
    else:
        cur[1].append(r)
for g in grupos:
    sid=g[0]
    if sid=='sem-id':
        # separa cada batida em grupo proprio
        for r in g[1]:
            grupos.append((f'sem-id@{ts(r).strftime("%H:%M:%S")}',[r]))
grupos=[g for g in grupos if g[0]!='sem-id']

for sid,rs in grupos:
    rs.sort(key=ts); a=ts(rs[0]); b=ts(rs[-1])
    print("\n"+"="*74)
    print(f"SESSAO {sid}  n={len(rs)}  {a.strftime('%Y-%m-%d %H:%M:%S')}Z -> {b.strftime('%H:%M:%S')}Z  ({(b-a).total_seconds():.0f}s)")
    print(f"  motivo/tipo seq: {[ (r.get('tipo'),r.get('motivo')) for r in rs ][:4]}")
    # coleta linhas
    alll=[]
    for r in rs:
        for L in r.get('linhas',[]) or []:
            alll.append((round((ts(r)-a).total_seconds()), L))
    sc=[L for _,L in alll if '[scripts]' in L]
    gl=[L for _,L in alll if '[globais]' in L]
    bd=[L for _,L in alll if '[build]' in L]
    print("  SCRIPTS:", sc[:2] if sc else "NENHUMA LINHA [scripts]")
    print("  GLOBAIS:", gl[:2] if gl else "NENHUMA LINHA [globais]")
    print("  BUILD(reportado):", bd[:1] if bd else "NENHUM [build]")
    ev=[(t,L) for t,L in alll if any(k in L for k in ('[clique]','[toque]','[tela]','[erro]','[TRAVA]','[acao]','[jogo]','[input]','[garagem]','[audio]','[som]'))]
    print("  EVENTOS (todos, dedup seq):")
    seen=set(); out=[]
    for t,L in ev:
        k=L
        if k in seen: continue
        seen.add(k); out.append((t,L))
    for t,L in out[-12:]:
        print(f"    +{t}s {L[:180]}")
    # gaps
    gp=[]
    for i in range(1,len(rs)):
        d=(ts(rs[i])-ts(rs[i-1])).total_seconds()
        if d>4: gp.append((d,(ts(rs[i-1])-a).total_seconds(),(ts(rs[i])-a).total_seconds()))
    print(f"  GAPS>4s: {gp if gp else 'nenhum'}")
