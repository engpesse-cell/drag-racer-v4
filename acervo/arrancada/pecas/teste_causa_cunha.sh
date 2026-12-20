#!/bin/bash
set -u
A=/var/www/bancada/carros/audi.js
B=/root/arrancada/pecas/audi.js.bak_causa
cp "$A" "$B"
trap 'cp "$B" "$A"; echo RESTAURADO' EXIT
python3 - "$A" <<'EOF'
import sys,re
p=sys.argv[1]; s=open(p).read()
s2=re.sub(r'carro3d:\s*"[^"]+"', 'carro3d: "/models/audi/scene.gltf"', s, count=1)
open(p,'w').write(s2)
print('FLIPADO:', re.search(r'carro3d:\s*"[^"]+"', s2).group(0))
EOF
cd /root/arrancada/pecas
python probe_final.py > /dev/null 2>&1
mv final.json final_gltf.json
echo FIM
