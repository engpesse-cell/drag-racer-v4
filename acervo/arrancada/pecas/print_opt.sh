#!/bin/bash
set -u
cd /root/arrancada/pecas
python probe_final.py > /dev/null 2>&1
cp final.json final_opt.json
for i in 0 1 2 3 4; do cp -f final_0$i.png pista_opt_$i.png 2>/dev/null; done
echo PRONTO
