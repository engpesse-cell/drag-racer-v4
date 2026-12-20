import json, collections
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

now = ts(rows[-1]['_servidor_quando'])
print('SNAPSHOT srv_ultimo_registro=', now.isoformat(), '| BR=', now.astimezone(BR).strftime('%H:%M:%S'))

owner = [r for r in rows if 'Macintosh' in (r.get('_ua') or '') or 'iPhone' in (r.get('_ua') or '')]
sess = collections.OrderedDict()
for r in owner:
    sess.setdefault(r.get('sessao'), []).append(r)

for s, rs in sess.items():
    if s == 'sem-id':
        continue
    beats = [r for r in rs if r.get('tipo') == 'batida']
    ab = next((r for r in rs if r.get('tipo') == 'abertura-principal'), None)
    if not beats:
        continue
    print('=' * 76)
    print('SESSAO', s)
    if ab:
        aq = ts(ab['ambiente']['quando'])
        print('  abriu  BR=%s UTC=%s  tela=%s dpr=%s idioma=%s' % (
            aq.astimezone(BR).strftime('%H:%M:%S'), aq.strftime('%H:%M:%S'),
            ab['ambiente'].get('tela'), ab['ambiente'].get('dpr'), ab['ambiente'].get('idioma')))
    b0, bl = beats[0], beats[-1]
    print('  1a batida BR=%s ms=%s | ultima BR=%s ms=%s' % (
        ts(b0['_servidor_quando']).astimezone(BR).strftime('%H:%M:%S'), b0.get('ms_desde_abertura'),
        ts(bl['_servidor_quando']).astimezone(BR).strftime('%H:%M:%S'), bl.get('ms_desde_abertura')))
    dur = (bl.get('ms_desde_abertura') or 0) - (b0.get('ms_desde_abertura') or 0)
    print('  duracao=%d s | n_batidas=%d | silencio_ate_agora=%.0f s' % (
        dur // 1000, len(beats), (now - ts(bl['_servidor_quando'])).total_seconds()))
    gaps = []
    for i in range(1, len(beats)):
        d = (ts(beats[i]['_servidor_quando']) - ts(beats[i - 1]['_servidor_quando'])).total_seconds()
        if d > 4.0:
            gaps.append((beats[i - 1].get('ms_desde_abertura'), beats[i].get('ms_desde_abertura'), d))
    print('  buracos>4s=%d' % len(gaps))
    for g in gaps:
        print('     %5.1fs  ms %s -> %s  (BR %s)' % (
            g[2], g[0], g[1], ts(beats[0]['_servidor_quando']).astimezone(BR).strftime('%H:%M:%S')))
    # linhas chave
    for r in rs:
        for x in (r.get('linhas') or []):
            if x.startswith('+') and ('[scripts]' in x or '[globais]' in x):
                print('  ', x[:200])
                break
    for r in rs:
        for x in (r.get('linhas') or []):
            if '[build]' in x:
                b = json.loads(x.split('[build]', 1)[1].strip())
                print('   BUILD relatado: gerado=%s hub.js=%s index=%s log.js=%s' % (
                    b['gerado'], b['arquivos'].get('hub.js'), b['arquivos'].get('index.html'),
                    b['arquivos'].get('log.js')))
                break
        else:
            continue
        break
    ev = []
    for r in rs:
        for x in (r.get('linhas') or []):
            ev.append(x)
    print('  ULTIMOS 5:')
    for x in ev[-5:]:
        print('    ', x[:230])
