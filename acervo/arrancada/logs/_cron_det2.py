import json, datetime, hashlib, os, glob

PATH = '/root/arrancada/logs/acessos-2026-11-17.jsonl'
rows = []
for line in open(PATH):
    line = line.strip()
    if not line:
        continue
    try:
        d = json.loads(line)
    except Exception:
        continue
    d['_t'] = datetime.datetime.fromisoformat(d['_servidor_quando'])
    rows.append(d)

def owner(d):
    return ('Macintosh' in d.get('_ua', '') or 'iPhone' in d.get('_ua', '')) and \
           (d.get('ambiente') or {}).get('plataforma') == 'MacIntel'

own = [d for d in rows if owner(d)]
print('rows dono (MacIntel) no arquivo inteiro:', len(own))
print('ultimo row dono:', own[-1]['_t'].strftime('%H:%M:%S'), '| sessao', own[-1]['sessao'])
print('ultimo row de QUALQUER tipo no arquivo:', rows[-1]['_t'].strftime('%H:%M:%S'), '| sessao', rows[-1]['sessao'],
      '| plat', (rows[-1].get('ambiente') or {}).get('plataforma'))

sid = 'smwla0mq45wln6'
rs = [d for d in own if d['sessao'] == sid]
print()
print('=== SESSAO', sid, '===')
t0, t1 = rs[0]['_t'], rs[-1]['_t']
print('primeira batida: %s  ultima: %s  duracao: %.1f s' % (
    t0.strftime('%H:%M:%S.%f')[:12], t1.strftime('%H:%M:%S.%f')[:12], (t1 - t0).total_seconds()))

ms = [d.get('ms_desde_abertura') for d in rs if isinstance(d.get('ms_desde_abertura'), (int, float))]
print('ms_desde_abertura: %s .. %s (%d batidas)' % (min(ms), max(ms), len(ms)))
print('delta ms entre batidas:', [b - a for a, b in zip(ms, ms[1:])])
print('delta servidor (s):', [round((b['_t'] - a['_t']).total_seconds(), 2) for a, b in zip(rs, rs[1:])])
gaps_ms = [(a, b, b - a) for a, b in zip(ms, ms[1:]) if b - a > 4000]
gaps_srv = [(a['_t'].strftime('%H:%M:%S'), b['_t'].strftime('%H:%M:%S'), round((b['_t'] - a['_t']).total_seconds(), 2))
            for a, b in zip(rs, rs[1:]) if (b['_t'] - a['_t']).total_seconds() > 4]
print('GAPS > 4s (client ms):', gaps_ms if gaps_ms else 'NENHUM')
print('GAPS > 4s (servidor) :', gaps_srv if gaps_srv else 'NENHUM')

print()
print('linhas do ultimo beat (ms=%s):' % rs[-1].get('ms_desde_abertura'))
for l in rs[-1].get('linhas') or []:
    print('  ', l)

print()
alll = []
for d in rs:
    for l in d.get('linhas') or []:
        alll.append((d.get('ms_desde_abertura'), l))
uniq = []
for msy, l in alll:
    if l not in [u[1] for u in uniq]:
        uniq.append((msy, l))
print('linhas UNICAS na sessao (%d de %d):' % (len(uniq), len(alll)))
for msy, l in uniq:
    print('  ms=%-7s %s' % (msy, l))
print()
print('marcadores de erro/aviso/excecao:', [l for _, l in alll if any(k in l.lower() for k in ('erro', 'error', 'except', 'falha', 'aviso', 'warn'))])

# ---- build: versoes.json atual vs reportado ----
print()
print('=== BUILD ===')
vj = json.load(open('/root/arrancada/versoes.json'))
print('versoes.json gerado:', vj['gerado'], '| n arquivos:', len(vj['arquivos']))

bline = [l for _, l in uniq if '[build]' in l]
rep = json.loads(bline[0].split('[build] ', 1)[1]) if bline else None
print('reportado pelo navegador gerado:', rep['gerado'], '| n arquivos:', len(rep['arquivos']))

d1, d2 = vj['arquivos'], rep['arquivos']
so_vj = {k: v for k, v in d1.items() if d2.get(k) != v}
so_rep = {k: v for k, v in d2.items() if d1.get(k) != v}
print('divergencias:', 'NENHUMA (versoes.json == reportado)' if not so_vj and not so_rep else {'so_no_versoes': so_vj, 'so_no_reportado': so_rep})

# hash real dos arquivos servidos
bases = ['/root/arrancada', '/root/arrancada/_arrancada', '/root/arrancada/public', '/root/arrancada/site']
print()
for b in bases:
    hits = glob.glob(b + '/index.html')
    if hits:
        print('base servida provavel:', b)
        diffs = []
        for nome, h in d1.items():
            p = os.path.join(b, nome)
            if not os.path.exists(p):
                diffs.append((nome, h, 'AUSENTE'))
                continue
            real = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:8]
            if real != h:
                diffs.append((nome, h, real))
        if diffs:
            print('  arquivos com hash != versoes.json (%d):' % len(diffs))
            for n, h, r in diffs:
                print('    %-22s versoes=%-9s disco=%s' % (n, h, r))
        else:
            print('  todos os hashes batem com o disco')
