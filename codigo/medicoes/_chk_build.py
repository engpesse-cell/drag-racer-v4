import hashlib,json,os
ROOT='/root/arrancada'
man=json.load(open(ROOT+'/versoes.json'))
print('manifesto gerado:',man['gerado'])
print(f"{'arquivo':22} {'manifesto':10} {'disco':10} {'mtime':20} ok")
dif=[]
for f,h in man['arquivos'].items():
    p=os.path.join(ROOT,f)
    if not os.path.exists(p):
        print(f'{f:22} {h:10} {"AUSENTE":10}'); dif.append(f); continue
    d=hashlib.md5(open(p,'rb').read()).hexdigest()[:8]
    import datetime
    mt=datetime.datetime.fromtimestamp(os.path.getmtime(p)).strftime('%H:%M:%S')
    ok=d==h
    if not ok: dif.append(f)
    print(f'{f:22} {h:10} {d:10} {mt:20} {"OK" if ok else "DIFERE"}')
print()
print('DIFEREM:',dif)
# conferir se ha outro versoes.json servido
for cand in ('/var/www','/srv','/root/bancada','/root/arrancada/bancada'):
    pass
