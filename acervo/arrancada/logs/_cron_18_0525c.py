import json, glob, datetime, collections, re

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

owner=[r for r in rows if 'Macintosh' in ua(r) or 'iPhone' in ua(r)]
print("TOTAL linhas Macintosh/iPhone hoje:", len(owner))
uas=collections.Counter(ua(r) for r in owner)
for u,c in uas.items(): print(f"  {c}x  {u}")

print("\n=== linha do tempo (todas as batidas dono, arquivo inteiro) ===")
owner.sort(key=lambda r: ts(r) or datetime.datetime.min.replace(tzinfo=datetime.timezone.utc))
for r in owner:
    t=ts(r)
    amb=r.get('ambiente') or {}
    print(f"{t.isoformat() if t else '?'} | {r.get('sessao')} | {r.get('tipo')}/{r.get('motivo')} | ms={r.get('ms_desde_abertura')} | plat={amb.get('plataforma')} dpr={amb.get('dpr')} tela={amb.get('tela')}")
