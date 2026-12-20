import json, re, subprocess

V = json.load(open('/root/arrancada/versoes.json'))
found = None
with open('/root/arrancada/logs/acessos-2026-11-17.jsonl') as f:
    for l in f:
        if 'Macintosh' not in l and 'iPhone' not in l:
            continue
        try:
            d = json.loads(l)
        except Exception:
            continue
        for ln in (d.get('linhas') or []):
            i = ln.find('[build]')
            if i < 0:
                continue
            txt = ln[i + 7:].strip()
            try:
                b = json.loads(txt)
            except Exception as e:
                continue
            found = (d.get('sessao'), b)
if not found:
    print('nenhum [build] parseavel')
    raise SystemExit
s, b = found
print('sessao do ultimo [build]:', s)
print('gerado browser :', b.get('gerado'))
print('gerado versoes :', V['gerado'])
print('gerado igual   :', b.get('gerado') == V.get('gerado'))
ba, va = b.get('arquivos', {}), V.get('arquivos', {})
print('arquivos igual :', ba == va, '| n browser', len(ba), '| n versoes', len(va))
for k in sorted(set(ba) | set(va)):
    if ba.get(k) != va.get(k):
        print('  difere', k, ba.get(k), va.get(k))
print()
print('mtimes servidos (/var/www/bancada):')
for k in ['index.html', 'jogo.js', 'hub.js', 'cameras.js', 'carros.json', 'versoes.json']:
    p = '/var/www/bancada/' + k
    print('  %-14s %s' % (k, subprocess.check_output(['stat', '-c', '%y', p], text=True).strip()))
