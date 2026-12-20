#!/usr/bin/env python3
import json, glob
from datetime import datetime, timezone, timedelta
from collections import Counter, defaultdict

AGORA = datetime.now(timezone.utc); CORTE = AGORA - timedelta(hours=3)
def ts(s):
    try: return datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

recs=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            line=line.strip()
            if not line: continue
            try: d=json.loads(line)
            except Exception: continue
            t=ts(d.get('_servidor_quando'))
            if t is None or t < CORTE: continue
            recs.append((t,d))
recs.sort(key=lambda x:x[0])
print("total linhas na janela 3h:", len(recs), "de", recs[0][0].isoformat(), "a", recs[-1][0].isoformat())

# agrupa por (sessao) e por ua
grupos=defaultdict(list)
for t,d in recs:
    grupos[(d.get('sessao'), (d.get('_ua') or '')[:60])].append((t,d))

print("\n%-18s %-6s %-8s %-8s %-10s %s" % ("sessao","n","ini","fim","dur_s","ua/plat"))
for (s,ua),lst in sorted(grupos.items(), key=lambda kv: kv[1][0][0]):
    ini,fim=lst[0][0],lst[-1][0]
    plat = (lst[-1][1].get('ambiente') or {}).get('plataforma','-')
    tipo_ua = 'HEADLESS' if 'Headless' in ua else ('SAFARI-MAC' if 'Macintosh' in ua else 'outro')
    gaps=[]
    for i in range(1,len(lst)):
        g=(lst[i][0]-lst[i-1][0]).total_seconds()
        if g>4: gaps.append((round((lst[i-1][0]-ini).total_seconds(),1), round(g,1)))
    print("%-18s %-6d %-8s %-8s %-10d %s | plat=%s | gaps>4s=%s" % (
        s, len(lst), ini.strftime('%H:%M:%S'), fim.strftime('%H:%M:%S'),
        int((fim-ini).total_seconds()), tipo_ua, plat, gaps[:6]))

print("\nplataformas:", Counter((d.get('ambiente') or {}).get('plataforma') for t,d in recs if d.get('ambiente')))
print("idiomas:", Counter((d.get('ambiente') or {}).get('idioma') for t,d in recs if d.get('ambiente')))
print("IPs:", Counter(d.get('_ip') for t,d in recs).most_common(5))
