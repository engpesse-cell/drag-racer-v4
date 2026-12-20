import json, hashlib, os
base='/root/arrancada'
man=json.load(open(f'{base}/versoes.json'))
print("manifest gerado:", man['gerado'])
print(f"{'arquivo':<22}{'manifesto':<10}{'disco(md5)':<11}status")
diff=[]
for f,h in man['arquivos'].items():
    p=os.path.join(base,f)
    if not os.path.exists(p):
        print(f"{f:<22}{h:<10}{'AUSENTE':<11}FALTA"); diff.append(f); continue
    real=hashlib.md5(open(p,'rb').read()).hexdigest()[:8]
    st='ok' if real==h else 'DIFERENTE (editado depois de publicar)'
    if real!=h: diff.append(f)
    print(f"{f:<22}{h:<10}{real:<11}{st}")
print("\ndivergentes:", len(diff), diff)
