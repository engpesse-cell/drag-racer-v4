import json, glob
from datetime import datetime, timezone, timedelta
from collections import Counter

FILES = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
AGORA = datetime.now(timezone.utc); CORTE = AGORA - timedelta(hours=3)

def ts(d):
    q=d.get('_servidor_quando')
    if q:
        try: return datetime.fromisoformat(q.replace('Z','+00:00')).astimezone(timezone.utc)
        except Exception: pass
    q=(d.get('ambiente') or {}).get('quando')
    if q:
        try: return datetime.fromisoformat(q.replace('Z','+00:00')).astimezone(timezone.utc)
        except Exception: pass
    return None

rows=[]
for fp in FILES:
    with open(fp, errors='replace') as f:
        for line in f:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            t=ts(d)
            if t is None or t<CORTE: continue
            rows.append((t,d))

rows.sort(key=lambda x:x[0])
print("janela:", rows[0][0].isoformat(), "->", rows[-1][0].isoformat(), "| linhas:", len(rows))
print("\n=== IPs ==="); print(Counter(d.get('_ip') for _,d in rows).most_common(6))
print("\n=== UAs (curto) ===")
for ua,c in Counter((d.get('_ua') or '?')[:70] for _,d in rows).most_common(10):
    print(f"  {c:5d}  {ua}")
print("\n=== plataformas ==="); print(Counter((d.get('ambiente') or {}).get('plataforma','-') for _,d in rows).most_common(6))

# sessoes e seus intervalos
sess={}
for t,d in rows:
    sess.setdefault(d.get('sessao') or '(sem)', []).append((t,d))
print("\n=== SESSOES NA JANELA (todas) ===")
for s,ev in sorted(sess.items(), key=lambda kv: kv[1][0][0]):
    ev.sort(key=lambda x:x[0])
    ua=(ev[0][1].get('_ua') or '')
    tag='DONO' if ('Macintosh' in ua or 'iPhone' in ua) else 'outro'
    gaps=[(ev[i][0]-ev[i-1][0]).total_seconds() for i in range(1,len(ev))]
    mx=max(gaps) if gaps else 0
    print(f"  [{tag}] {s:18s} n={len(ev):4d} {ev[0][0].strftime('%H:%M:%S')}->{ev[-1][0].strftime('%H:%M:%S')}UTC dur={(ev[-1][0]-ev[0][0]).total_seconds():7.1f}s maxgap={mx:5.1f}s ua={ua[:45]}")

# atividade por minuto entorno da morte do dono (03:50:20-03:50:33)
print("\n=== atividade global 03:49:00 -> 03:53:00 UTC (por 10s) ===")
b=Counter()
for t,d in rows:
    if datetime(2026,11,18,3,49,tzinfo=timezone.utc) <= t <= datetime(2026,11,18,3,53,tzinfo=timezone.utc):
        b[t.replace(second=t.second//10*10,microsecond=0).strftime('%H:%M:%S')]+=1
for k in sorted(b): print(f"  {k}  {b[k]:4d}")
