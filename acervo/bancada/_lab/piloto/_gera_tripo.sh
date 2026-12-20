#!/usr/bin/env bash
# Gera os dois corpos do piloto (masculino e feminino) no Tripo.
# Modelo v3.1 com textura: 30 créditos por corpo = 60 no total.
# Uso: bash _gera_tripo.sh
set -u
cd /var/www/bancada/_lab/piloto || exit 1
mkdir -p tripo

COMUM="racing driver standing straight, arms slightly away from the body, A-pose, wearing a fitted black racing suit with subtle fabric folds, closed matte full-face helmet with dark smoked visor completely hiding the face, racing gloves and boots, realistic human proportions and anatomy, full body visible head to boots, plain grey background, no logos, no text"

masculino="full body photograph of one adult man, 1.80 m tall, athletic build, $COMUM"
feminino="full body photograph of one adult woman, 1.68 m tall, athletic slim build, $COMUM"

echo "### MASCULINO"
tripo make "$masculino" --for game-pc --model tripo-v3.1 --then "convert:GLTF" \
  --name piloto-m --out tripo/masculino --json 2>&1 | tail -3

echo "### FEMININO"
tripo make "$feminino" --for game-pc --model tripo-v3.1 --then "convert:GLTF" \
  --name piloto-f --out tripo/feminino --json 2>&1 | tail -3

echo "### ARQUIVOS"
find tripo -type f \( -name "*.glb" -o -name "*.gltf" \) -printf "%p %s bytes\n"
