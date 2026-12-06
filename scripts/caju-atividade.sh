#!/usr/bin/env bash
# caju-atividade.sh — atualiza o sinal de trabalho do Caju no Habblaud.
#
# FALLBACK MANUAL — o normal já é automático: o hook do vigia
# (vigia-bate-papo, de minuto a minuto, sem tokens) escreve o ficheiro
# de atividade sozinho quando o Caju está a trabalhar ou em reunião.
# Este helper só serve para o Caju escrever a atividade à mão quando
# for preciso (ex.: uma reunião improvisada sem evento no calendário
# e sem mensagens no chat de REUNIÃO).
#
# Uso (nesta VM, onde corre o Muse):
#   scripts/caju-atividade.sh "Título curto" "O que o Caju está a fazer"
#   scripts/caju-atividade.sh --limpar     # trabalho acabou → volta a ocioso
#
# Escreve C:\Users\caju\.proctype\caju-atividade.json no PC da Proctype
# por SSH. A ponte (scripts/habblaud-caju.mjs, polling de 10 s) lê esse
# ficheiro e envia `activity` ao Habblaud com esse texto, por isso o
# Yerardo vê o Caju a trabalhar e o que ele está a fazer, em vez de
# "ocioso". Sem gastar tokens parado: só escreve quando é chamado.
# A atividade caduca sozinha 10 min depois de `atualizado_em`; para um
# trabalho longo, chamar outra vez com o texto atualizado.
set -euo pipefail

SSH=(ssh -i "$HOME/.ssh/id_ed25519"
  -o "ProxyCommand=python3 $HOME/workspace/proctype-vigia-draft/ssh-proxy.py %h %p"
  -o ConnectTimeout=15
  -o BatchMode=yes)
ARQ='C:\Users\caju\.proctype\caju-atividade.json'

if [ "${1:-}" = "--limpar" ]; then
  "${SSH[@]}" caju@100.103.227.72 "del $ARQ" 2>/dev/null || true
  echo "atividade limpa (Caju volta a ocioso)"
  exit 0
fi

if [ "$#" -lt 2 ]; then
  echo "uso: $0 \"Título curto\" \"O que o Caju está a fazer\"" >&2
  echo "     $0 --limpar" >&2
  exit 1
fi

JSON="$(jq -nc --arg t "$1" --arg x "$2" --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{estado: "trabalho", titulo: $t, texto: $x, atualizado_em: $ts}')"
printf '%s' "$JSON" | "${SSH[@]}" caju@100.103.227.72 \
  "powershell -NoProfile -Command \"\$input | Set-Content -Path '$ARQ' -Encoding UTF8\""
echo "atividade atualizada: $2"
