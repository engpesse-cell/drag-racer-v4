import json, hashlib, os

v = json.load(open("/root/arrancada/versoes.json"))
arq = v["arquivos"]

def md5_8(p):
    h = hashlib.md5()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()[:8]

for base in ("/var/www/bancada", "/var/www/bancada/_arrancada", "/root/arrancada"):
    print("\n=== BASE %s ===" % base)
    if not os.path.isdir(base):
        print("  (nao existe)"); continue
    ig = 0; dif = 0; fal = 0
    for nome, h in arq.items():
        p = os.path.join(base, nome)
        if not os.path.isfile(p):
            fal += 1
            print("  FALTA  %-20s versoes.json=%s" % (nome, h))
            continue
        real = md5_8(p)
        if real == h:
            ig += 1
        else:
            dif += 1
            import datetime
            mt = datetime.datetime.fromtimestamp(os.path.getmtime(p)).strftime("%d/%m %H:%M")
            print("  DIFERE %-20s versoes.json=%s  arquivo=%s  (mtime %s)" % (nome, h, real, mt))
    print("  -> iguais=%d diferem=%d faltam=%d (de %d)" % (ig, dif, fal, len(arq)))
