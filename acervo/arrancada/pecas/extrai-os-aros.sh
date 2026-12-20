#!/bin/bash
# extrai-os-aros.sh — aro original de cada carro que tem malha no GLB. Roda em CPU.
set -u
PY=/root/venv_glb/bin/python
cd /root/arrancada/pecas || exit 1

roda () { echo "=================== $*"; $PY extrai-aro-raio.py "$@" 2>&1; echo; }

# AUDI (ficha audi -> /models/audi/scene.gltf) — 4 nos de roda separados
roda audi --glb models/audi/scene.gltf --nos Object_15 --rodas 1 --aro 15 --larg 195 --serie 60 \
  --canto dianteiro --lado 1 --nota "Audi Quattro B2 — Ronal 16 raios, 6Jx15 ET45, pneu 195/60R15."
roda audi --glb models/audi/scene.gltf --nos Object_44 --rodas 1 --aro 15 --larg 195 --serie 60 \
  --canto traseiro --lado 1 --nota "Audi Quattro B2 — mesmo aro nas 4 rodas (6Jx15)."

# SUPRA / 2JZ (ficha 2jz -> /models/supra/scene.gltf) — aro e pneu em nos separados
roda 2jz --glb models/supra/scene.gltf --nos esta80_wheel_chargespeed.001_esta80_chargespeed_wheel_0 \
  --rodas 2 --aro 17 --larg 235 --serie 45 --canto dianteiro --lado 1 \
  --nota "Supra MK4 (2JZ-GTE) — Chargespeed 17x8 dianteira, pneu 235/45R17."
roda 2jz --glb models/supra/scene.gltf --nos esta80_wheel_chargespeed_esta80_chargespeed_wheel_0 \
  --rodas 2 --aro 17 --larg 255 --serie 40 --canto traseiro --lado 1 \
  --nota "Supra MK4 (2JZ-GTE) — Chargespeed 17x9.5 traseira, pneu 255/40R17."

# IMPREZA 22B (ficha ej22b -> /models/impreza/scene.gltf) — 1 no por roda
roda ej22b --glb models/impreza/scene.gltf --nos Object_184 --rodas 1 --aro 17 --larg 235 --serie 40 \
  --canto dianteiro --lado 1 --nota "Impreza 22B STi — aro 17\" prata de fabrica, pneu 235/40R17."
roda ej22b --glb models/impreza/scene.gltf --nos Object_193 --rodas 1 --aro 17 --larg 235 --serie 40 \
  --canto traseiro --lado 1 --nota "Impreza 22B STi — mesmo aro nas 4 rodas."

# HAYABUSA (ficha hayabusa -> /models/hayabusa/scene.gltf) — aro diant e tras em nos proprios
roda hayabusa --glb models/hayabusa/scene.gltf --nos Wheel_F_pivot_rims_Material.003_0 \
  --rodas 1 --aro 17 --larg 120 --serie 70 --canto dianteiro --lado 1 \
  --nota "Hayabusa — aro dianteiro 3.50x17, pneu 120/70ZR17."
roda hayabusa --glb models/hayabusa/scene.gltf --nos Wheel_B_pivot_rims_Material.003_0 \
  --rodas 1 --aro 17 --larg 190 --serie 50 --canto traseiro --lado 1 \
  --nota "Hayabusa — aro traseiro 6.00x17, pneu 190/50ZR17."
