#!/bin/bash
# Vigia LOWSIDE (Steam 5493460) — avisa quando existir build jogável.
# Silencioso quando nada mudou (modo no_agent do cron: stdout vazio = sem mensagem).
set -u
EST=/root/arrancada/estado/lowside_build.json
mkdir -p "$(dirname "$EST")"
ATUAL=$(curl -s --max-time 25 "https://store.steampowered.com/api/appdetails?appids=5493460&l=english" \
  | python3 -c '
import json,sys
try:
    x=json.load(sys.stdin)["5493460"]["data"]
except Exception:
    print("ERRO"); raise SystemExit
rd=x.get("release_date") or {}
print(json.dumps({
 "coming_soon": rd.get("coming_soon"),
 "data": rd.get("date"),
 "demos": x.get("demos"),
 "packages": x.get("packages"),
 "metacritic": bool(x.get("metacritic")),
 "price": (x.get("price_overview") or {}).get("final_formatted"),
}, sort_keys=True))
')
if [ "$ATUAL" = "ERRO" ] || [ -z "$ATUAL" ]; then
  echo "VIGIA LOWSIDE: API da Steam nao respondeu (sem conclusao)."
  exit 0
fi
if [ ! -f "$EST" ]; then
  printf '%s\n' "$ATUAL" > "$EST"
  exit 0
fi
ANTERIOR=$(cat "$EST")
if [ "$ATUAL" != "$ANTERIOR" ]; then
  printf '%s\n' "$ATUAL" > "$EST"
  echo "LOWSIDE MUDOU NO AR — REA pode valer agora."
  echo "antes:  $ANTERIOR"
  echo "agora:  $ATUAL"
  if printf '%s' "$ATUAL" | grep -q '"demos": *null' && printf '%s' "$ANTERIOR" | grep -q '"demos": *null'; then
    echo "obs: demos continuam nulos — mudou preco/data, nao apareceu build."
  fi
fi
