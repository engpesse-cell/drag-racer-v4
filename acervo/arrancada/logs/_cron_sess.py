import json, glob, datetime, collections

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
recs = []
for f in files:
    with open(f, 'r', encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln: continue
            try: recs.append(json.loads(ln))
            except Exception: pass

def ua_of(r):
    return r.get('_ua') or (r.get('ambiente') or {}).get('ua') or ''

def is_owner(r):
    ua = ua_of(r)
    return ('Macintosh' in ua) or ('iPhone' in ua)

def ts(r):
    s = r.get('_servidor_quando') or ''
    try: return datetime.datetime.fromisoformat(s.replace('Z','+00:00'))
    except Exception: return None

now = datetime.datetime.now(datetime.timezone.utc)
cut = now - datetime.timedelta(hours=3)
print("agora UTC:", now.isoformat(), " corte 3h:", cut.isoformat())

own = [r for r in recs if is_owner(r) and ts(r)]
own.sort(key=ts)
# sessões após corte
recent = [r for r in own if ts(r) >= cut]
print("batidas dono total:", len(own), " nas ultimas 3h:", len(recent))

sess = collections.OrderedDict()
for r in own:
    sess.setdefault(r.get('sessao') or 'sem-id', []).append(r)

print("\n=== TODAS as sessoes do dono (hora UTC, ultima batida, n, ua-curto) ===")
for sid, rows in sess.items():
    a, b = ts(rows[0]), ts(rows[-1])
    dur = (b - a).total_seconds()
    ua = ua_of(rows[0])
    short = 'iPhone' if 'iPhone' in ua else ('Mac18.5' if 'Version/18.5' in ua else ('Mac26.6' if 'Version/26.6' in ua else 'Mac27.2'))
    flag = ' <== 3h' if b >= cut else ''
    print(f"{sid:20s} {a.strftime('%H:%M:%S')}->{b.strftime('%H:%M:%S')} dur={dur:7.0f}s n={len(rows):4d} {short}{flag}")
