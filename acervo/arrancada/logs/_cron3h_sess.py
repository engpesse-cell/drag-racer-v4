#!/usr/bin/env python3
import json, glob, datetime, collections

AGORA = datetime.datetime.now(datetime.timezone.utc)
JANELA = AGORA - datetime.timedelta(hours=3)

linhas = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    with open(f, encoding='utf-8', errors='replace') as fh:
        for ln in fh:
            ln = ln.strip()
            if not ln:
                continue
            try:
                linhas.append(json.loads(ln))
            except Exception:
                pass

def ts(l):
    s = l.get('_servidor_quando') or ''
    try:
        return datetime.datetime.fromisoformat(s)
    except Exception:
        return None

print('TOTAL registros:', len(linhas))
print('AGORA UTC:', AGORA.isoformat(), ' janela desde:', JANELA.isoformat())

# todas as sessoes com UA Macintosh/iPhone
sess = collections.defaultdict(list)
for l in linhas:
    ua = l.get('_ua') or (l.get('ambiente') or {}).get('ua') or ''
    if 'Macintosh' in ua or 'iPhone' in ua or 'iPad' in ua:
        sess[l.get('sessao')].append(l)

print('SESSOES dono (todo o arquivo):', len(sess))
resumo = []
for s, ev in sess.items():
    ev.sort(key=lambda x: (ts(x) or AGORA))
    t0, t1 = ts(ev[0]), ts(ev[-1])
    ua = ev[0].get('ambiente', {}).get('ua', '')[:80]
    resumo.append((t0, s, len(ev), ua, t1))
for t0, s, n, ua, t1 in sorted(resumo):
    dentro = 'JANELA' if t1 and t1 >= JANELA else 'antiga'
    print(f'{s:18s} inicio={t0} fim={t1} batidas={n:3d} {dentro} ua={ua}')
