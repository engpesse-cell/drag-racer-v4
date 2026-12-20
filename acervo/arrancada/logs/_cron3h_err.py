#!/usr/bin/env python3
import json, glob, datetime, collections, re

AGORA = datetime.datetime.now(datetime.timezone.utc)
JANELA = AGORA - datetime.timedelta(hours=3)
linhas = []
for f in sorted(glob.glob('/root/arrancada/logs/acessos-*.jsonl')):
    for ln in open(f, encoding='utf-8', errors='replace'):
        ln = ln.strip()
        if ln:
            try: linhas.append(json.loads(ln))
            except Exception: pass

def ts(l):
    try: return datetime.datetime.fromisoformat(l.get('_servidor_quando') or '')
    except Exception: return None

sess = collections.defaultdict(list)
for l in linhas:
    sess[l.get('sessao')].append(l)

tags = collections.Counter()
erros = collections.Counter()
for s, ev in sess.items():
    ev.sort(key=lambda x: ts(x) or AGORA)
    t0 = ts(ev[0]); t1 = ts(ev[-1])
    ua = ev[-1].get('ambiente', {}).get('ua', '') or ev[-1].get('_ua', '')
    if not ('Macintosh' in ua or 'iPhone' in ua):
        continue
    if t1 < JANELA:
        continue
    for e in ev:
        for ln in (e.get('linhas') or []):
            m = re.match(r'\+\d+ms \[(\w+)\]', ln)
            if m: tags[m.group(1)] += 1
            if '[promise]' in ln or '[erro]' in ln or '[error]' in ln:
                erros[ln.split('] ', 1)[-1][:120]] += 1
print('TAGS:', dict(tags))
print('ERROS (janela, sessoes dono):')
for k, v in erros.most_common(20):
    print(f'  {v:3d}x  {k}')

# detalhar sessao smwkprz3k9scly: linha do tempo de eventos ao redor dos erros
for s in ['smwkprz3k9scly', 'smwkq8w6pr1tv2', 'smwkr5xzd1uwek']:
    ev = sorted(sess[s], key=lambda x: ts(x) or AGORA)
    t0 = ts(ev[0])
    ls = ev[-1].get('linhas') or []
    print('\n---', s, 'buffer final', len(ls), 'linhas')
    for i, ln in enumerate(ls):
        if '[promise]' in ln or '[erro]' in ln:
            for j in range(max(0, i - 2), min(len(ls), i + 2)):
                print('   ', ls[j][:150])
            print('    >> ERRO em', ln[:150])
