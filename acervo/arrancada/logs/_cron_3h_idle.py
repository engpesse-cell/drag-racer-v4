import json, re
from datetime import datetime, timedelta
rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
by = {}
for r in rows:
    by.setdefault(r['sessao'], []).append(r)

sel = ['smwkr3cinn8yfm', 'smwkr5ohkrffe1', 'smwkr5xzd1uwek', 'smwkr7lobmstbu',
       'smwks7io1hh5p7', 'smwku4v7igqfle', 'smwkuj08uj8lhl', 'smwkujhm4esyui',
       'smwkujtdooydlf', 'smwkum6t7x6k5v', 'smwkumq5v73zrx', 'smwkun7tv5lw6l',
       'smwkv5jtjwvbvx', 'smwkx8y0262x9s']
for s in sel:
    rs = sorted(by[s], key=lambda x: x['_t'])
    bats = [x for x in rs if x.get('tipo') == 'batida']
    dur = (rs[-1]['_t'] - rs[0]['_t']).total_seconds()
    lastms = 0
    uniq = {}
    for r in rs:
        for l in (r.get('linhas') or []):
            m = re.match(r'\+(\d+)ms ', l)
            if m:
                t = int(m.group(1))
                uniq[l] = t
                lastms = max(lastms, t)
    # eventos = lines with click/tela/pointer/console/TRAVA
    ev = {l: t for l, t in uniq.items()
          if any(k in l for k in ('[click]', '[tela]', '[pointerdown]', '[console', '[TRAVA]'))}
    last_ev_ms = max(ev.values()) if ev else 0
    idle = dur - last_ev_ms / 1000.0
    n_ev = len(ev)
    # crescimento do buffer na ultima metade
    print(f'{s}: dur={dur:.0f}s  ultimo_evento=+{last_ev_ms/1000:.1f}s  '
          f'ocioso_ate_morrer={idle:.0f}s  eventos_unicos={n_ev}  buf_unicas={len(uniq)}')
