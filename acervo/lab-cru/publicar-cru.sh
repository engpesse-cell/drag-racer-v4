#!/bin/bash
# Publica a BANCADA CRUA (lab-cru) em DOIS lugares:
#   1) https://bancada.listerfy.com.br/_lab/   (link de teste interno)
#   2) https://bancada.listerfy.com.br/        (LINK RAIZ — ordem do dono, 16/11/2026:
#      "todas as últimas versões sempre no link raiz")
# A versão publicada do app (The Master Shifter / dinamômetro virtual) fica preservada
# intacta em https://bancada.listerfy.com.br/index-app.html (mesma pasta, assets relativos
# continuam resolvendo). Nada é apagado.
# DONO ÚNICO (15/11/2026): esta é a única sessão que publica esta página.
set -e
ORIGEM=/root/lab-cru/index.html
DEST=/var/www/bancada/_lab
RAIZ=/var/www/bancada

# 0) integridade: recusa publicar se o arquivo não passou no parser
python3 - <<'PY'
import re
s = open('/root/lab-cru/index.html').read()
js = re.search(r'<script>(.*)</script>', s, re.S).group(1)
open('/tmp/lab_cru_check.js', 'w').write(js)
PY
node --check /tmp/lab_cru_check.js || { echo "ABORTADO: sintaxe inválida"; exit 1; }

# 1) destrava
for f in "$ORIGEM" "$DEST/index.html" "$RAIZ/index.html"; do chattr -i "$f" 2>/dev/null || true; done

# 2) app aprovada preservada (só na primeira vez que a raiz passa a servir o lab)
if [ ! -f "$RAIZ/index-app.html" ]; then
  cp -a "$RAIZ/index.html" "$RAIZ/index-app.html"
  chown www-data:www-data "$RAIZ/index-app.html"; chmod 644 "$RAIZ/index-app.html"
  echo "app aprovada preservada em /index-app.html"
fi

# 3) publicação em /_lab (link de teste)
cp "$DEST/index.html" "$DEST/index.html.bak-$(date +%Y%m%d%H%M)" 2>/dev/null || true
cp -a "$ORIGEM" "$DEST/index.html"
cp -a /root/lab-cru/motor_main.js /root/lab-cru/motor_vivo_lab.js "$DEST/"
chown www-data:www-data "$DEST/index.html" "$DEST/motor_vivo_lab.js" "$DEST/motor_main.js"
chmod 644 "$DEST/index.html" "$DEST/motor_vivo_lab.js" "$DEST/motor_main.js"

# 4) publicação na RAIZ (link oficial) — a última versão é sempre a da raiz
cp "$RAIZ/index.html.bak-$(date +%Y%m%d%H%M)" /dev/null 2>/dev/null || true
cp -a "$ORIGEM" "$RAIZ/index.html"
chown www-data:www-data "$RAIZ/index.html"; chmod 644 "$RAIZ/index.html"

# 5) trava tudo (impede um deploy de outro fluxo sobrescrever a raiz sem medir)
chattr +i "$DEST/index.html"
chattr +i "$RAIZ/index.html"
chattr +i "$ORIGEM" 2>/dev/null || true

# 6) confere nos DOIS links: bytes, http, marcadores
echo "bytes local: $(wc -c < "$ORIGEM") · /_lab: $(wc -c < "$DEST/index.html") · raiz: $(wc -c < "$RAIZ/index.html")"
for U in "https://bancada.listerfy.com.br/_lab/" "https://bancada.listerfy.com.br/"; do
  CODE=$(curl -s -o /tmp/pub.html -w "%{http_code}" "$U?nc=$RANDOM")
  echo "$U -> http $CODE · servido $(wc -c < /tmp/pub.html) bytes · $(grep -o '<title>[^<]*</title>' /tmp/pub.html | head -1)"
  for m in "OVER-REV MECANICO" "CORTADOR = corte de combustivel" "CURVA DE PNEU RADIAL"; do
    grep -q "$m" /tmp/pub.html && echo "  ok: $m" || echo "  FALTA: $m"
  done
done
echo "app aprovada: $(curl -s -o /dev/null -w '%{http_code}' https://bancada.listerfy.com.br/index-app.html)"
