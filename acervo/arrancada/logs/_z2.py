import json, datetime, collections

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
rows = []
for ln, line in enumerate(open(PATH), 1):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    ts = d.get('_servidor_quando')
    if not ts:
        continue
    d['_t'] = datetime.datetime.fromisoformat(ts)
    d['_ln'] = ln
    rows.append(d)

# every owner row, to show session boundaries over the whole file
owner = [d for d in rows if 'Macintosh' in (d.get('_ua') or '') or 'iPhone' in (d.get('_ua') or '')]
sess = collections.OrderedDict()
for d in owner:
    sess.setdefault(d.get('sessao'), []).append(d)
print("=== TODAS as sessões do dono no arquivo ===")
for s, ev in sess.items():
    ev.sort(key=lambda x: x['_t'])
    print(s, 'n=', len(ev), ev[0]['_t'].strftime('%m-%d %H:%M:%S'), '->', ev[-1]['_t'].strftime('%H:%M:%S'),
          'dur=%.1fs' % (ev[-1]['_t'] - ev[0]['_t']).total_seconds(),
          'ua_ver=', 'v27.2' if '27.2' in (ev[0].get('_ua') or '') else ('v18.5' if '18.5' in (ev[0].get('_ua') or '') else '?'))

TARGET = 'smwk6bp5grps64'
print("\n=== DETALHE sessão %s ===" % TARGET)
ev = sorted(sess[TARGET], key=lambda x: x['_t'])
t0 = ev[0]['_t']
for d in ev:
    off = (d['_t'] - t0).total_seconds()
    print('#' + str(d['_ln']), d['_t'].strftime('%H:%M:%S.%f')[:-3], '(+%.1fs)' % off,
          '| tipo=', d.get('tipo'), '| motivo=', d.get('motivo'),
          '| ms=', d.get('ms_desde_abertura'), '| enviados=', d.get('enviados'),
          '| ip=', d.get('_ip'), '| ref=', (d.get('_referer') or '')[:60])
    amb = d.get('ambiente')
    if amb:
        print('    ambiente keys:', list(amb.keys()))
    lins = d.get('linhas') or []
    print('    linhas(%d):' % len(lins))
    for L in lins:
        print('      >', str(L)[:400])

print("\n=== linhas 'sem-id' ===")
for d in sorted(sess['sem-id'], key=lambda x: x['_t']):
    print('#' + str(d['_ln']), d['_t'].isoformat(), d.get('tipo'), d.get('motivo'), d.get('ms_desde_abertura'))
    print(json.dumps({k: v for k, v in d.items() if not k.startswith('_')}, ensure_ascii=False)[:1500])
