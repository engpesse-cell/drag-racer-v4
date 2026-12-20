import hashlib, json, os, datetime
base = '/root/arrancada'
v = json.load(open(base + '/versoes.json'))
print('versoes.json gerado:', v['gerado'], '(03:00:18)')
print()
ok = []
bad = []
falta = []
for nome, h in sorted(v['arquivos'].items()):
    p = os.path.join(base, nome)
    if not os.path.isfile(p):
        falta.append(nome); continue
    d = open(p, 'rb').read()
    real = hashlib.md5(d).hexdigest()[:8]
    mt = datetime.datetime.fromtimestamp(os.path.getmtime(p)).strftime('%H:%M:%S')
    (ok if real == h else bad).append((nome, h, real, mt))
print('IGUAIS  : %d' % len(ok))
for n, h, r, mt in ok: print('   ok   %-22s %s  (mtime %s)' % (n, h, mt))
print()
print('DIFERENTES : %d  <== versoes.json nao corresponde ao arquivo no ar' % len(bad))
for n, h, r, mt in bad: print('   DIF  %-22s versoes=%-9s disco=%-9s mtime=%s' % (n, h, r, mt))
if falta: print('FALTANDO:', falta)
print()
# arquivos no disco que NAO estao no versoes.json
for nome in ('exposicao.js', 'three.min.js', 'models/GLTFLoader.js'):
    p = os.path.join(base, nome)
    if os.path.isfile(p):
        r = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]
        print('fora do versoes.json: %-22s md5=%s' % (nome, r))
