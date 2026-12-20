import hashlib,json,os,datetime
A='/root/arrancada'; B='/var/www/bancada'
man=json.load(open(A+'/versoes.json'))['arquivos']
def h(p):
    try: return hashlib.md5(open(p,'rb').read()).hexdigest()[:8]
    except: return 'AUSENTE'
print(f"{'arquivo':20} {'manifesto':10} {'/root/arrancada':16} {'/var/www/bancada':16} mtime_www")
for f,mh in man.items():
    pa=os.path.join(A,f); pb=os.path.join(B,f)
    mt=''
    if os.path.exists(pb): mt=datetime.datetime.fromtimestamp(os.path.getmtime(pb)).strftime('%d/%m %H:%M')
    print(f'{f:20} {mh:10} {h(pa):16} {h(pb):16} {mt}')
print()
print('existe /var/www/bancada/versoes.json:',h(B+'/versoes.json'),' /root:',h(A+'/versoes.json'))
