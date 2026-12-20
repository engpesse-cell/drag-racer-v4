#!/bin/bash
# Extrai TODAS as conversas do WhatsApp de um backup do iPhone (Mac) e gera um .zip de textos.
# Uso: duplo clique, ou no Terminal: bash extrair_whatsapp_iphone.sh
# Usa apenas o que todo Mac tem: sqlite3, zip, date, plutil.
set -u

WORK="$HOME/Desktop/whatsapp_corretor_$(date +%Y%m%d_%H%M)"
mkdir -p "$WORK/txt"
echo "== Extraindo conversas do WhatsApp =="
echo

# ---------- 1. Achar o backup ----------
CANDIDATOS=()
[ -n "${BACKUP_DIR:-}" ] && CANDIDATOS+=("$BACKUP_DIR")
CANDIDATOS+=("$HOME/Library/Application Support/MobileSync/Backup")
CANDIDATOS+=("$HOME/Documents/3uTools/Backup")
CANDIDATOS+=("$HOME/Library/Application Support/3uTools/Backup")
CANDIDATOS+=("$HOME/3uTools/Backup")

ACHOU=""; MELHOR_M=0
for raiz in "${CANDIDATOS[@]}"; do
  [ -d "$raiz" ] || continue
  for d in "$raiz"/*/; do
    [ -f "${d}Manifest.db" ] || continue
    M=$(date -r "${d}Manifest.db" +%s 2>/dev/null || echo 0)
    if [ "$M" -gt "$MELHOR_M" ]; then MELHOR_M=$M; ACHOU="$d"; fi
  done
done

if [ -z "$ACHOU" ]; then
  echo "NAO ACHEI BACKUP NESTE MAC."
  for raiz in "${CANDIDATOS[@]}"; do echo "  procuro em: $raiz"; done
  echo
  echo "1) O backup do iPhone ja terminou? (Finder > iPhone > Fazer backup agora)"
  echo "2) Se ja terminou e mesmo assim nao acho: o macOS esta bloqueando o acesso."
  echo "   Ajustes do Sistema > Privacidade e Seguranca > Acesso Total ao Disco"
  echo "   > ligue o Terminal > feche e abra o Terminal > rode o comando de novo."
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi
B="${ACHOU%/}"
echo "Backup: $B"

# ---------- 1b. macOS bloqueou a leitura? ----------
if ! sqlite3 "$B/Manifest.db" "SELECT count(*) FROM Files;" >/dev/null 2>&1; then
  echo
  echo "O macOS BLOQUEOU a leitura do backup (permissao), nao e erro do backup."
  echo "1. Abra Ajustes do Sistema"
  echo "2. Privacidade e Seguranca > Acesso Total ao Disco"
  echo "3. Ligue o Terminal na lista (botao + se ele nao aparecer)"
  echo "4. Feche o Terminal, abra de novo e rode o mesmo comando"
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi

# ---------- 2. Backup criptografado? ----------
if [ -f "$B/Manifest.plist" ] && command -v plutil >/dev/null 2>&1; then
  ENC=$(plutil -extract IsEncrypted raw -o - "$B/Manifest.plist" 2>/dev/null)
  if [ "$ENC" = "true" ]; then
    echo
    echo "ESSE BACKUP ESTA CRIPTOGRAFADO. Assim eu nao consigo ler."
    echo "No Finder: desmarque 'Criptografar backup local' e clique em 'Fazer backup agora' de novo."
    echo "Pressione Enter para fechar."
    read -r _
    exit 1
  fi
fi

# ---------- 3. Achar o banco do WhatsApp dentro do backup ----------
FILEID=$(sqlite3 "$B/Manifest.db" \
  "SELECT fileID FROM Files WHERE relativePath='ChatStorage.sqlite'
   ORDER BY (domain LIKE '%whatsapp%') DESC, length(fileID) LIMIT 1;" 2>/dev/null)
if [ -z "$FILEID" ]; then
  echo "Esse backup nao tem os dados do WhatsApp."
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi
FONTE="$B/${FILEID:0:2}/$FILEID"
if [ ! -f "$FONTE" ]; then
  echo "Arquivo do WhatsApp nao encontrado no backup ($FONTE)."
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi
DB="$WORK/ChatStorage.sqlite"
cp "$FONTE" "$DB"
echo "Banco do WhatsApp copiado ($(du -h "$DB" | cut -f1))."

# ---------- 4. Descobrir o formato do banco (varia por versao do iOS) ----------
tem_tabela(){ sqlite3 "$DB" "SELECT 1 FROM sqlite_master WHERE type='table' AND name='$1';"; }
tem_coluna(){ sqlite3 "$DB" "PRAGMA table_info($1);" | cut -d'|' -f2 | grep -qx "$2" && echo 1; }

if [ -n "$(tem_tabela ZWACHATSESSION)" ]; then SES="ZWACHATSESSION"
elif [ -n "$(tem_tabela ZWACHATS)" ]; then SES="ZWACHATS"
else SES=""; fi

if [ -z "$SES" ] || [ -z "$(tem_tabela ZWAMESSAGE)" ]; then
  echo "Formato de banco que eu ainda nao conheco. Guardei em: $DB"
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi

TXT=""
for c in ZTEXT ZCONTENT ZMESSAGEBODY; do [ -n "$(tem_coluna ZWAMESSAGE $c)" ] && TXT="$c" && break; done
DTA=""
for c in ZMESSAGEDATE ZSENTDATE; do [ -n "$(tem_coluna ZWAMESSAGE $c)" ] && DTA="$c" && break; done
CHATFK=""
for c in ZCHATSESSION ZCHAT; do [ -n "$(tem_coluna ZWAMESSAGE $c)" ] && CHATFK="$c" && break; done
FROMME=""
for c in ZISFROMME; do [ -n "$(tem_coluna ZWAMESSAGE $c)" ] && FROMME="$c" && break; done
NOME=""
[ -n "$(tem_coluna $SES ZPARTNERNAME)" ] && NOME="ZPARTNERNAME"

TXT=${TXT:-ZTEXT}; DTA=${DTA:-ZMESSAGEDATE}; CHATFK=${CHATFK:-ZCHATSESSION}
echo "Formato: $SES / texto=$TXT / data=$DTA / conversa=$CHATFK"

FILTRO_SISTEMA=""
[ -n "$FROMME" ] && FILTRO_SISTEMA="AND coalesce($FROMME,0)<>2"
echo

# ---------- 5. Uma conversa por arquivo .txt ----------
N_CONV=0; N_MSG=0
echo "conversa;mensagens;primeira;ultima" > "$WORK/_resumo.csv"

for PK in $(sqlite3 "$DB" "SELECT Z_PK FROM $SES ORDER BY Z_PK;"); do
  QTD=$(sqlite3 "$DB" "SELECT COUNT(*) FROM ZWAMESSAGE WHERE $CHATFK=$PK $FILTRO_SISTEMA;")
  [ "${QTD:-0}" -gt 0 ] || continue

  if [ -n "$NOME" ]; then
    PARCEIRO=$(sqlite3 "$DB" "SELECT coalesce(nullif(trim($NOME),''),'Contato '||Z_PK) FROM $SES WHERE Z_PK=$PK;")
  else
    PARCEIRO="Contato $PK"
  fi
  [ -z "$PARCEIRO" ] && PARCEIRO="Contato $PK"
  ESC=${PARCEIRO//\'/\'\'}
  SEGURO=$(echo "$PARCEIRO" | tr '/\\:*?"<>|' '________' | cut -c1-80)
  [ -z "$SEGURO" ] && SEGURO="Contato_$PK"
  ARQ="$WORK/txt/WhatsApp Chat with $SEGURO.txt"

  if [ -n "$FROMME" ]; then
    AUTOR="CASE WHEN $FROMME=1 THEN 'Corretor' ELSE '$ESC' END"
  else
    AUTOR="'$ESC'"
  fi

  sqlite3 "$DB" "
    SELECT strftime('%d/%m/%Y %H:%M', $DTA + 978307200, 'unixepoch', 'localtime')
           || ' - ' || $AUTOR || ': '
           || replace(replace(coalesce(nullif($TXT,''),'<Midia oculta>'), char(13),' '), char(10),' ')
    FROM ZWAMESSAGE
    WHERE $CHATFK=$PK $FILTRO_SISTEMA
    ORDER BY $DTA;" 2>/dev/null > "$ARQ"

  if [ ! -s "$ARQ" ]; then rm -f "$ARQ"; continue; fi

  N_CONV=$((N_CONV+1)); N_MSG=$((N_MSG+QTD))
  PRIM=$(sqlite3 "$DB" "SELECT strftime('%d/%m/%Y', min($DTA)+978307200,'unixepoch','localtime') FROM ZWAMESSAGE WHERE $CHATFK=$PK $FILTRO_SISTEMA;")
  ULT=$(sqlite3 "$DB" "SELECT strftime('%d/%m/%Y', max($DTA)+978307200,'unixepoch','localtime') FROM ZWAMESSAGE WHERE $CHATFK=$PK $FILTRO_SISTEMA;")
  echo "$PARCEIRO;$QTD;$PRIM;$ULT" >> "$WORK/_resumo.csv"
done

echo "Conversas: $N_CONV   Mensagens: $N_MSG"
echo

if [ "$N_CONV" -eq 0 ]; then
  echo "Nenhuma conversa com texto encontrada. Guardei o banco em: $DB"
  echo "Pressione Enter para fechar."
  read -r _
  exit 1
fi

# ---------- 6. Empacotar ----------
ZIP="$WORK/whatsapp_conversas.zip"
rm -f "$DB"
if command -v zip >/dev/null 2>&1; then
  ( cd "$WORK" && zip -r -q whatsapp_conversas.zip txt _resumo.csv )
elif command -v ditto >/dev/null 2>&1; then
  ditto -c -k --sequesterRsrc "$WORK/txt" "$ZIP"
else
  ( cd "$WORK" && tar czf whatsapp_conversas.tar.gz txt _resumo.csv )
  ZIP="$WORK/whatsapp_conversas.tar.gz"
fi

echo "PRONTO. Resumo da extracao:"
echo "  conversas: $N_CONV"
echo "  mensagens: $N_MSG"
echo "  pasta:     $WORK"
echo "  zip:       $ZIP"
echo
echo "Me manda o arquivo whatsapp_conversas.zip aqui no chat."
open "$WORK" 2>/dev/null
echo "Pressione Enter para fechar."
read -r _
