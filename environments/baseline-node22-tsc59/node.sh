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

STACK_KB=$(( MEM_KB > 65536 ? MEM_KB - 32768 : MEM_KB / 2 ))
if [ "$STACK_KB" -lt 1024 ]; then
  STACK_KB=1024
fi

exec node --max-old-space-size="$MEM_MB" --stack-size="$STACK_KB" "$SCRIPT" "$@"
