import json
from datetime import datetime

def T(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))

for sess in ('smwk4srkr45mye', 'smwk6bp5grps64'):
    beats = []
    for l in open('/root/arrancada/logs/acessos-2026-11-17.jsonl'):
        l = l.strip()
        if not l:
            continue
        d = json.loads(l)
        if d['sessao'] == sess and d['tipo'] == 'batida':
            beats.append(d)
    last = max(beats, key=lambda d: d['ms_desde_abertura'] or 0)
    print('=' * 90)
    print('SESSAO', sess, '| ultima batida ms=', last['ms_desde_abertura'],
          '| n linhas=', len(last.get('linhas') or []))
    for x in last.get('linhas') or []:
        low = x.lower()
        if any(k in low for k in ('erro', 'carreg', '3d', 'preview', 'script', 'globais', 'tela]')):
            print('   *', x[:260])
