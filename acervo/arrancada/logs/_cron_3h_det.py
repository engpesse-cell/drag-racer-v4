import json, re
from datetime import datetime, timezone, timedelta

rows = json.load(open('/tmp/dono_rows.json'))
for r in rows:
    r['_t'] = datetime.fromisoformat(r['_t'])
    r['_t'] = r['_t'] if r['_t'].tzinfo else r['_t'].replace(tzinfo=timezone.utc)

now = datetime.now(timezone.utc)
CUT = now - timedelta(hours=3)

by = {}
for r in rows:
    by.setdefault(r.get('sessao'), []).append(r)

def secs(t):
    return t.strftime('%H:%M:%S')

WINDOW = []
for s, rs in by.items():
    rs.sort(key=lambda x: x['_t'])
    if s == 'sem-id':
        continue
    t1 = rs[-1]['_t']
    if t1 >= CUT:
        WINDOW.append((s, rs))
WINDOW.sort(key=lambda x: x[1][0]['_t'])

print("JANELA: >= %s UTC (3h)\n" % CUT.isoformat())
for s, rs in WINDOW:
    t0, t1 = rs[0]['_t'], rs[-1]['_t']
    amb = rs[0].get('ambiente') or {}
    ua = (rs[0].get('_ua') or amb.get('ua') or '')
    dev = 'iPhone' if 'iPhone' in ua else 'Mac'
    print("=" * 78)
    print(f"SESSAO {s}  [{dev}]  {secs(t0)} -> {secs(t1)}  dur={int((t1-t0).total_seconds())}s  n={len(rs)}")
    print(f"  tipo_abertura={rs[0].get('tipo')} url={amb.get('url')} tela={amb.get('tela')} dpr={amb.get('dpr')}")

    # batidas
    bats = [x for x in rs if x.get('tipo') == 'batida']
    ms = [x.get('ms_desde_abertura') for x in bats if x.get('ms_desde_abertura') is not None]
    gaps = []
    for i in range(1, len(bats)):
        a, b = bats[i-1], bats[i]
        dt = (b['_t'] - a['_t']).total_seconds()
        if dt > 4:
            gaps.append((int(a['ms_desde_abertura']/1000), round(dt, 1), b.get('motivo')))
    # tambem gaps em ms_desde_abertura (relogio do cliente)
    mg = [(int(m/1000), round((m - ms[i-1])/1000, 1)) for i, m in enumerate(ms) if i and (m - ms[i-1]) > 4000]
    print(f"  batidas={len(bats)} ms_range={ms[0] if ms else '-'}..{ms[-1] if ms else '-'}")
    print(f"  GAPS>4s (servidor): {gaps if gaps else 'nenhum'}")
    print(f"  GAPS>4s (cliente ms): {mg if mg else 'nenhum'}")

    # scripts / globais / build / telas
    scripts, globais, build, telas = [], [], [], []
    eventos = []
    for r in rs:
        for l in (r.get('linhas') or []):
            ll = l.strip()
            if '[scripts]' in ll and not scripts:
                scripts.append(ll)
            if '[globais]' in ll and not globais:
                globais.append(ll)
            if '[build]' in ll and not build:
                build.append(ll)
            if re.match(r'^\+\d+ms \[(tela|clique|toque|tap|evento|erro|fim|estado)', ll):
                eventos.append((r['_t'], ll))
            elif re.match(r'^\+\d+ms \[', ll):
                eventos.append((r['_t'], ll))
    print(f"  SCRIPTS: {scripts[0][:300] if scripts else 'nao registrado'}")
    print(f"  GLOBAIS: {globais[0][:300] if globais else 'nao registrado'}")
    print(f"  BUILD(relatado): {build[0][:400] if build else 'nao registrado'}")
    print("  ULTIMOS 5 EVENTOS:")
    for t, l in eventos[-5:]:
        print(f"     {secs(t)}  {l[:220]}")
    if not eventos:
        last = rs[-1]
        print(f"     (sem eventos; ultimo tipo={last.get('tipo')} motivo={last.get('motivo')} linhas={len(last.get('linhas') or [])})")
    print()
