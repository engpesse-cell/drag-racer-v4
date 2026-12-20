#!/bin/bash
# publicar-arrancada.sh — publica a ARRANCADA em DOIS lugares:
#   1) https://bancada.listerfy.com.br/_arrancada/   (link de trabalho)
#   2) https://bancada.listerfy.com.br/              (LINK RAIZ — ordem do dono, 16/11/2026:
#      "todas as últimas versões sempre no link raiz" = o jogo completo é o que abre na raiz)
# A versão publicada do app (dinamômetro virtual) fica preservada em /index-app.html.
# Verifica sintaxe de todo JS antes de publicar; recusa se algo estiver quebrado.
set -e
ORIGEM=/root/arrancada
DEST=/var/www/bancada/_arrancada
RAIZ=/var/www/bancada

# 0) CARIMBO DE BUILD: regera versoes.json (md5 dos arquivos publicados).
# Sem isso o arquivo fica congelado na data em que foi criado, o navegador do dono
# reporta build velho no log e ninguém sabe qual versão está sendo testada
# (medido 17/11: versoes.json parado em 03:00:18 com jogo.js já reescrito às 20:03).
python3 "$ORIGEM/gerar-versoes.py"

# 0.1) sintaxe de cada JS (node --check) — sem isso, uma virgula derruba a pagina inteira
for f in "$ORIGEM"/*.js; do
  node --check "$f" || { echo "ABORTADO: sintaxe invalida em $(basename "$f")"; exit 1; }
done

# 1) /_arrancada (link de trabalho)
mkdir -p "$DEST"
cp -a "$ORIGEM"/*.js "$ORIGEM"/*.html "$ORIGEM"/*.json "$DEST"/ 2>/dev/null || true
# UM CARRO = UM ARQUIVO: carros/<id>.js + carros/index.js (registro) vao junto
mkdir -p "$DEST/carros" "$DEST/pecas"
cp -a "$ORIGEM"/carros/*.js "$DEST/carros"/ 2>/dev/null || true
cp -a "$ORIGEM"/pecas/*.js "$DEST/pecas"/ 2>/dev/null || true
chown -R www-data:www-data "$DEST/carros" 2>/dev/null || true
chmod 644 "$DEST"/carros/*.js "$DEST"/pecas/*.js 2>/dev/null || true
chown -R www-data:www-data "$DEST"
chmod 644 "$DEST"/*
# IMAGENS: o cp acima só leva js/html/json. A arte de tela mora em arte/lote/*.png.
# Sem esta linha o jogo pede /_arrancada/arte/lote/*.png e leva 404 (medido 16/11).
mkdir -p "$DEST/arte/lote"
cp -a "$ORIGEM"/arte/lote/*.png "$DEST/arte/lote"/ 2>/dev/null || true
chown -R www-data:www-data "$DEST/arte" 2>/dev/null || true
find "$DEST/arte" -type d -exec chmod 755 {} \; 2>/dev/null || true
find "$DEST/arte" -type f -exec chmod 644 {} \; 2>/dev/null || true
# `chmod 644 "$DEST"/*` tira o bit x da PASTA carros -> nginx responde 403/404 com
# "Permission denied (13)" em carros/*.js. Por isso a pasta volta a 755 DEPOIS dele.
chmod 755 "$DEST/carros" "$DEST/pecas" 2>/dev/null || true
# FOTOS DE REFERÊNCIA (regra do dono: comparar lado a lado). Sem esta linha a página
# de comparação aponta para um arquivo que não foi publicado e o painel 1 fica vazio.
mkdir -p "$DEST/fotos-reais"
cp -a "$ORIGEM"/fotos-reais/*.jpg "$DEST/fotos-reais"/ 2>/dev/null || true
chown -R www-data:www-data "$DEST/fotos-reais" 2>/dev/null || true
find "$DEST/fotos-reais" -type f -exec chmod 644 {} \; 2>/dev/null || true
# o `chmod 644 "$DEST"/*` lá em cima tira o bit x da PASTA e o nginx responde 404
# (Permission denied). Medido hoje: foto publicada e mesmo assim 404.
chmod 755 "$DEST/fotos-reais" 2>/dev/null || true

# 2) RAIZ: o jogo completo é o que abre em https://bancada.listerfy.com.br/
#    (mesmos arquivos, para os caminhos relativos do index resolverem na raiz)
chattr -i "$RAIZ/index.html" 2>/dev/null || true
if [ ! -f "$RAIZ/index-app.html" ]; then
  cp -a "$RAIZ/index.html" "$RAIZ/index-app.html"     # preserva o app aprovado na 1a vez
  chown www-data:www-data "$RAIZ/index-app.html"; chmod 644 "$RAIZ/index-app.html"
fi
cp -a "$ORIGEM"/*.js "$ORIGEM"/*.json "$RAIZ"/ 2>/dev/null || true
mkdir -p "$RAIZ/carros" "$RAIZ/pecas"
cp -a "$ORIGEM"/carros/*.js "$RAIZ/carros"/ 2>/dev/null || true
cp -a "$ORIGEM"/pecas/*.js "$RAIZ/pecas"/ 2>/dev/null || true
chown -R www-data:www-data "$RAIZ/carros" 2>/dev/null || true
chmod 644 "$RAIZ"/carros/*.js "$RAIZ"/pecas/*.js 2>/dev/null || true
cp -a "$ORIGEM/index.html" "$RAIZ/index.html"
chown www-data:www-data "$RAIZ"/*.js "$RAIZ"/*.json "$RAIZ/index.html" 2>/dev/null || true
chmod 644 "$RAIZ/index.html"

# 2.1) ARQUIVOS QUE SÓ EXISTEM NO DOCROOT (regra do regente, 21/11): `vaos-motor.js` é
#      especificação do PALCO e mora só em $RAIZ — o `cp *.js` da origem não o carrega, então
#      /_arrancada/ dava 404 nele (medido 21/11 12:2x) enquanto a raiz servia 200. Uma fonte só,
#      publicada nos dois links.
for f in vaos-motor.js; do
  if [ -f "$RAIZ/$f" ]; then
    cp -a "$RAIZ/$f" "$DEST/$f"
    chown www-data:www-data "$DEST/$f" 2>/dev/null || true
    chmod 644 "$DEST/$f" 2>/dev/null || true
  fi
done

# 3) prova local
echo "local: $(ls "$DEST" | tr '\n' ' ')"
echo "bytes index: $(wc -c < "$DEST/index.html") · raiz: $(wc -c < "$RAIZ/index.html")"

# 4) prova no dominio — os DOIS links
for U in "https://bancada.listerfy.com.br/_arrancada/" "https://bancada.listerfy.com.br/"; do
  CODE=$(curl -s -o /tmp/arr.html -w "%{http_code}" "$U?nc=$RANDOM")
  echo "$U -> http $CODE · $(wc -c < /tmp/arr.html) bytes · $(grep -o '<title>[^<]*</title>' /tmp/arr.html | head -1)"
  for m in "ARRANCADA" "pista.js" "fisica.js" "jogo.js"; do
    grep -q "$m" /tmp/arr.html && echo "  ok: $m" || echo "  FALTA: $m"
  done
done
for a in pista.js fisica.js cameras.js hud.js som.js jogo.js carros.json curvas.json engines.json; do
  echo "  /$a -> http $(curl -s -o /dev/null -w '%{http_code}' "https://bancada.listerfy.com.br/$a")"
done
