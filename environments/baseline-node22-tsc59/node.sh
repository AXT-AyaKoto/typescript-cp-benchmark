#!/bin/sh
set -eu

MEM_KB="${1:-1048576}"
SCRIPT="${2:-Main.js}"
if [ "$#" -ge 2 ]; then
  shift 2
else
  shift "$#"
fi

MEM_MB=$(( MEM_KB / 1024 ))
if [ "$MEM_MB" -lt 16 ]; then
  MEM_MB=16
fi

exec node --max-old-space-size="$MEM_MB" "$SCRIPT" "$@"
