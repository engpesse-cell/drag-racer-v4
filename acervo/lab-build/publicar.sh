#!/bin/bash
# Publica o lab do diretorio canonico para o site, com trava contra apagamento.
set -e
CANONICO=/root/lab-build
DEST=/var/www/bancada/_lab
chattr -i "$DEST/index.html" "$DEST/fisica.js" 2>/dev/null || true
cp -a "$CANONICO/index.html" "$CANONICO/fisica.js" "$DEST/"
mkdir -p "$DEST/carros" "$DEST/pecas" "$DEST/loja"; cp -a "$CANONICO/carros/." "$DEST/carros/"; cp -a "$CANONICO/pecas/." "$DEST/pecas/"; cp -a "$CANONICO/loja/." "$DEST/loja/"
chown -R www-data:www-data "$DEST"; chmod 644 "$DEST"/*.html "$DEST"/*.js 2>/dev/null || true
chattr +i "$DEST/index.html" "$DEST/fisica.js"
curl -s -o /dev/null -w "http %{http_code}\n" "https://bancada.listerfy.com.br/_lab/?carro=corvette"
