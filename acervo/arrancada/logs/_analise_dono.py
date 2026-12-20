import json, glob, datetime, collections

rows=[]
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln=ln.strip()
        if not ln: continue
        try: rows.append(json.loads(ln))
        except Exception: pass

def ts(r):
    q=r.get('_servidor_quando') or (r.get('ambiente') or {}).get('quando')
    try: return datetime.datetime.fromisoformat(q.replace('Z','+00:00'))
    except Exception: return None

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("agora UTC:", now.isoformat(), "| corte:", cut.isoformat(), "| linhas:", len(rows))

uas = collections.Counter(r.get('_ua','')[:90] for r in rows)
print("\n== UAs ==\n")
for u,c in uas.most_common(30): print(c, '|', u)

owner=[r for r in rows if ('Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or ''))]
print("\nowner lines total:", len(owner))
ow_recent=[r for r in owner if ts(r) and ts(r)>=cut]
print("owner linhas nas ultimas 3h:", len(ow_recent))
by=collections.OrderedDict()
for r in owner:
    by.setdefault(r.get('sessao'), []).append(r)
print("\n== sessoes do dono ==")
for s, rs in by.items():
    rs2=[r for r in rs if ts(r)]
    t0=min(ts(r) for r in rs2); t1=max(ts(r) for r in rs2)
    print(s, '| linhas:',len(rs), '|', rs2[0].get('_ua','')[:60], '|', t0.isoformat(), '->', t1.isoformat(), '| dup?', rs2[0]['sessao'] if rs2 else '')
