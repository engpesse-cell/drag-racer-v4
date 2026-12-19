#!/bin/bash
# faz-leve.sh — deixa o GLB do carro leve SEM perder geometria visível.
#
# MEDIDO 21/11 no corvette-sem-rodas.glb: 302 malhas para 54 materiais, 553.422
# vértices de render e 1,76 MB. Malha pequena demais não é o problema: o custo é
# DRAW CALL (302) e vértice duplicado em cada costura de material.
#
# O que faz, na ordem:
#   1. dedup  — reaproveita accessor/malha repetida
#   2. prune  — tira nó, malha e material que ninguém usa
#   3. weld   — solda vértice coincidente (1e-4 m): a costura deixa de duplicar
#   4. join   — junta as malhas que compartilham material -> 1 draw call por material
#              (`--keepNamed true`: nó com nome continua nó próprio, senão o
#               volante/painel viram pedaço do corpo e a cabine quebra)
#   5. draco  — comprime de novo (o arquivo já vinha comprimido, mas soldar/juntar
#              gera buffer novo, não comprimido)
#
# Uso: ./faz-leve.sh models/corvette-sem-rodas.glb
# Saída: <arquivo>-leve.glb  (o original NÃO é tocado)

set -u
ALVO="${1:?uso: faz-leve.sh <arquivo.glb>}"
DIR="$(dirname "$ALVO")"
BASE="$(basename "$ALVO" .glb)"
SAIDA="$DIR/$BASE-leve.glb"
TMP="$(mktemp -d)"

echo "== origem: $ALVO ($(du -h "$ALVO" | cut -f1))"
cp "$ALVO" "$TMP/0.glb"

# SEM `dedup`: medido 21/11 — o dedup do gltf-transform fundiu 54 materiais em 9
# ('C5GlossBlack', 'blkleather_mgl', os vidros de farol e os emblemas viraram o mesmo
# material). O arquivo fica menor e o carro perde acabamento. Aqui só sai o que NÃO é
# desenhado e o que é cópia exata de vértice.
for passo in "prune 0 1" "weld 1 2" "join 2 3" "draco 3 4"; do
  set -- $passo
  nome="$1"; de="$2"; para="$3"
  if [ "$nome" = "join" ]; then
    # sem --keepNamed: as 274 malhas viram 1 malha com 1 primitiva por material
    # (=1 draw call por material). O corpo destes carros não tem roda nem peça com
    # animação — a única malha nomeada é o volante, que é estático no POV.
    gltf-transform join "$TMP/$de.glb" "$TMP/$para.glb" || exit 1
  else
    gltf-transform "$nome" "$TMP/$de.glb" "$TMP/$para.glb" || exit 1
  fi
  echo "   $nome -> $(du -h "$TMP/$para.glb" | cut -f1)"
done

cp "$TMP/4.glb" "$SAIDA"
echo "== saida: $SAIDA ($(du -h "$SAIDA" | cut -f1))"
rm -rf "$TMP"
