import json, re
from datetime import datetime, timezone, timedelta
BR = timezone(timedelta(hours=-3))
rows = []
for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
    l = l.strip()
    if not l:
        continue
    try:
        rows.append(json.loads(l))
    except Exception:
        pass

def ts(s):
    return datetime.fromisoformat(s)

def timeline(sess):
    rs = [r for r in rows if r.get('sessao') == sess]
    ab = next((r for r in rs if r.get('tipo') == 'abertura-principal'), None)
    t0 = ts(ab['ambiente']['quando']) if ab else None
    # linha -> offset ms (dedupe por conteudo sem prefixo)
    seen = {}
    for r in rs:
        for x in (r.get('linhas') or []):
            m = re.match(r'\+(\d+)ms (.*)', x)
            if not m:
                continue
            off, corpo = int(m.group(1)), m.group(2)
            if corpo in seen:
                continue
            seen[corpo] = off
    itens = sorted(seen.items(), key=lambda kv: kv[1])
    print('=== %s (t0=%s BR)' % (sess, t0.astimezone(BR).strftime('%H:%M:%S') if t0 else '?'))
    for corpo, off in itens:
        t = (t0 + timedelta(milliseconds=off)).astimezone(BR).strftime('%H:%M:%S') if t0 else '?'
        if corpo.startswith('[build]') or corpo.startswith('[tempo]') or corpo.startswith('[init] log') or corpo.startswith('[globais]'):
            print('   %s +%6dms %s' % (t, off, corpo[:90]))
            continue
        print('   %s +%6dms %s' % (t, off, corpo[:170]))

for s in ('smwk1ho0afrzlx', 'smwk1xyuyscnzj', 'smwk20ls0fih51', 'smwk1fm60nljp9', 'smwk1h7gzgmaym', 'smwk1eshja5zbg'):
    timeline(s)
