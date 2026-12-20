import json, datetime as dt

LOG = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
BR = dt.timezone(dt.timedelta(hours=-3))
SID = 'smwk1ho0afrzlx'

def parse(ts):
    return dt.datetime.fromisoformat(ts.replace('Z', '+00:00'))

rows = []
for ln in open(LOG, encoding='utf-8', errors='replace'):
    ln = ln.strip()
    if not ln:
        continue
    try:
        d = json.loads(ln)
    except Exception:
        continue
    if d.get('sessao') != SID:
        continue
    d['_t'] = parse(d['_servidor_quando'])
    rows.append(d)
rows.sort(key=lambda r: r['_t'])

t0 = rows[0]['_t']
print('inicio sessao', t0.astimezone(BR).strftime('%H:%M:%S'))

# timeline unica de eventos, deduplicada (buffer repete)
vistos = set()
eventos = []
for r in rows:
    for l in (r.get('linhas') or []):
        if l in vistos:
            continue
        vistos.add(l)
        eventos.append((r.get('ms_desde_abertura'), r['_t'], l))

# ms confiavel vem do proprio texto do evento (+NNNms)
import re
def off(l):
    m = re.match(r'\+(\d+)ms', l)
    return int(m.group(1)) if m else None

ev = [(off(l), t, l) for (_, t, l) in eventos if off(l) is not None]
ev.sort(key=lambda x: x[0])

print('total eventos unicos:', len(ev), '| offset max', ev[-1][0])

def linha(x):
    return '%7.1fs %s %s' % (x[0]/1000.0, x[1].astimezone(BR).strftime('%H:%M:%S'), x[2][:150])

# gaps de batida
beats = [r for r in rows if r.get('tipo') == 'batida' and r.get('ms_desde_abertura')]
print('\n--- TODOS OS GAPS > 4s (com relogio) ---')
for i in range(1, len(beats)):
    a, b = beats[i-1], beats[i]
    g = (b['_t'] - a['_t']).total_seconds()
    if g > 4:
        print('  gap %5.1fs  de %5.1fs (%s) ate %5.1fs (%s)' % (
            g, a['ms_desde_abertura']/1000, a['_t'].astimezone(BR).strftime('%H:%M:%S'),
            b['ms_desde_abertura']/1000, b['_t'].astimezone(BR).strftime('%H:%M:%S')))

print('\n--- EVENTOS entre 600s e o fim (ultimos ~160s) ---')
for x in ev:
    if x[0] >= 600000:
        print(linha(x))

print('\n--- 12 ultimos eventos ---')
for x in ev[-12:]:
    print(linha(x))

print('\n--- primeiro e ultimo evento ---')
print(linha(ev[0]))
print(linha(ev[-1]))
print('\nultima batida:', rows[-1]['_t'].astimezone(BR).strftime('%H:%M:%S'),
      'ms=', rows[-1].get('ms_desde_abertura'))
