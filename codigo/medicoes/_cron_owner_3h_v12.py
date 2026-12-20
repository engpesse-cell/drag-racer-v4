#!/usr/bin/env python3
import json, glob
from datetime import datetime, timezone, timedelta

now = datetime.now(timezone.utc); cut = now - timedelta(hours=3)
def parse(ts):
    try: return datetime.fromisoformat(ts.replace('Z','+00:00'))
    except: return None

rows = []
for f in glob.glob('/root/arrancada/logs/acessos-*.jsonl'):
    for line in open(f, errors='replace'):
        line=line.strip()
        if not line: continue
        try: d=json.loads(line)
        except: continue
        ua=(d.get('_ua') or '')+' '+((d.get('ambiente') or {}).get('ua') or '')
        if 'Macintosh' not in ua and 'iPhone' not in ua: continue
        t=parse(d.get('_servidor_quando') or '')
        if t and t>=cut: rows.append((t,d))

S={}
for t,d in rows: S.setdefault(d.get('sessao') or 'sem-id',[]).append((t,d))

print(f"{'sessao':16} {'inicio(UTC)':20} {'fim(UTC)':20} {'dur':>6} {'bt':>4} {'plat':10} {'tela':10} {'dpr':4} {'toque':8} gaps>4s")
for sid,evs in sorted(S.items(), key=lambda kv: kv[1][0][0]):
    evs.sort(key=lambda x:x[0]); t0,t1=evs[0][0],evs[-1][0]
    amb=evs[-1][1].get('ambiente') or {}
    bat=[t for t,d in evs if d.get('tipo')=='batida']
    gaps=[]
    for a,b in zip(bat,bat[1:]):
        g=(b-a).total_seconds()
        if g>4: gaps.append(f"{g:.0f}s@+{(a-t0).total_seconds():.0f}")
    print(f"{sid:16} {t0.strftime('%H:%M:%S.%f')[:12]:20} {t1.strftime('%H:%M:%S.%f')[:12]:20} {(t1-t0).total_seconds():6.0f} {len(bat):4} {str(amb.get('plataforma'))[:10]:10} {str(amb.get('tela'))[:10]:10} {str(amb.get('dpr')):4} {str(amb.get('toque'))[:8]:8} {', '.join(gaps) if gaps else '-'}")

print()
for sid,evs in sorted(S.items(), key=lambda kv: kv[1][0][0]):
    evs.sort(key=lambda x:x[0]); t0=evs[0][0]
    print(f"\n===== {sid}  ({len(evs)} registros)  ua={evs[0][1].get('_ua','')[:110]}")
    amb0=evs[0][1].get('ambiente') or {}
    print(f"      ambiente.ua[0]={str(amb0.get('ua'))[:110]}  url={amb0.get('url')}")
    # tail de TODAS as linhas da ultima batida
    last=evs[-1][1]
    print(f"      ultima batida +{(evs[-1][0]-t0).total_seconds():.0f}s motivo={last.get('motivo')} ms_desde_abertura={last.get('ms_desde_abertura')} enviados={last.get('enviados')}")
    for ln in (last.get('linhas') or [])[-12:]:
        print("        " + ln[:200])
