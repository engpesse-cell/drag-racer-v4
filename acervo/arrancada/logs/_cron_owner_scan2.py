import json, glob, datetime as dt, collections, re

files = sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl'))
sess = collections.OrderedDict()
bad = 0
for f in files:
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
            except Exception:
                bad += 1
                continue
            s = r.get('sessao') or 'sem-id'
            sess.setdefault(s, []).append(r)

def ts(r):
    q = r.get('_servidor_quando')
    if q:
        return dt.datetime.fromisoformat(q).astimezone(dt.timezone.utc)
    return None

now = dt.datetime.now(dt.timezone.utc)
ini = now - dt.timedelta(hours=3)
print("AGORA_UTC", now.isoformat())
print("JANELA_UTC", ini.isoformat(), "->", now.isoformat())
print("AGORA_BRASILIA", (now - dt.timedelta(hours=3)).strftime('%H:%M:%S'))
print("arquivos", files, "sessoes", len(sess), "linhas_ruins", bad)
print()
rows = []
for s, rs in sess.items():
    rs2 = [r for r in rs if ts(r)]
    if not rs2:
        continue
    rs2.sort(key=lambda r: (ts(r), r.get('ms_desde_abertura') or 0))
    t0, t1 = ts(rs2[0]), ts(rs2[-1])
    ua = (rs2[0].get('ambiente') or {}).get('ua') or rs2[0].get('_ua') or ''
    ip = rs2[0].get('_ip')
    rows.append((t0, t1, s, len(rs2), ua, ip))

rows.sort()
print("TODAS AS SESSOES (start,end,id,batidas,ua-curto):")
for t0, t1, s, n, ua, ip in rows:
    dur = (t1 - t0).total_seconds()
    print(f"  {t0.strftime('%H:%M:%S')} -> {t1.strftime('%H:%M:%S')}Z  dur={dur:7.0f}s  n={n:5d}  {s}  {ua[:70]}")
