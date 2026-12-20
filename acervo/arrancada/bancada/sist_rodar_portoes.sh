#!/usr/bin/env bash
# bancada/sist_rodar_portoes.sh — roda os três portões de Sistema (Designer de Sistemas).
# Um só comando para o regente/QA: exit 0 = os três passaram; exit 1 = algum falhou.
set -u
cd "$(dirname "$0")/.." || exit 2
falhou=0
for t in sist_regressao_progressao sist_regressao_save sist_regressao_pagamento sist_regressao_catalogo; do
  saida=$(node "bancada/$t.js" 2>&1); codigo=$?
  if [ "$codigo" -eq 0 ]; then
    echo "PASSOU  $t"
  else
    echo "FALHOU  $t (exit $codigo)"
    echo "$saida" | grep -E 'FALHA|erro|Error' | head -5 | sed 's/^/        /'
    falhou=1
  fi
done
exit "$falhou"
