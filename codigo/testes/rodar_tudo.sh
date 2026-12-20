#!/bin/bash
# rodar_tudo.sh — a bateria do QA da ARRANCADA, um comando.
# Cada suite imprime uma linha por portao; no fim, o resumo de falhas.
# Uso: bash /root/arrancada/testes/rodar_tudo.sh [bloqueadores|som|hud|fluxo|mobile]
set -u
cd "$(dirname "$0")"
PEDIDO="${1:-tudo}"
FALHOU=0

roda() {
  local nome="$1"; shift
  echo ""
  echo "================ $nome ================"
  if "$@"; then :; else FALHOU=1; fi
}

if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "bloqueadores" ]; then
  roda "BLOQUEADORES do jogo.js" python3 -u teste_bloqueadores.py
fi
if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "som" ]; then
  roda "SOM (cadeia real, bancada)" python3 -u teste_som.py
fi
if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "hud" ]; then
  roda "HUD no celular" python3 -u teste_hud.py
fi
if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "showroom" ]; then
  roda "SHOWROOM e carteiras" python3 -u teste_showroom.py
fi
if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "fluxo" ]; then
  roda "FLUXO da interface" python3 -u teste_fluxo.py
fi
if [ "$PEDIDO" = "tudo" ] || [ "$PEDIDO" = "mobile" ]; then
  roda "FLUXO no celular (com capturas)" python3 -u teste_fluxo.py --mobile --shots
fi

echo ""
echo "================ FIM ================"
if [ "$FALHOU" = "0" ]; then echo "tudo passou"; else echo "houve suite com falha (ver acima)"; fi
exit "$FALHOU"
