#!/usr/bin/env bash
set -uo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: container-runner.sh <compile|run> --cmd <cmd> --meta <path> [--timeout-ms <ms>] [--hard-timeout-ms <ms>] [--input <path>] [--output <path>]" >&2
  exit 2
fi

MODE="$1"
shift

CMD=""
TIMEOUT_MS=""
HARD_TIMEOUT_MS=""
INPUT_PATH="/dev/null"
OUTPUT_PATH="/dev/null"
META_PATH=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    --cmd)
      CMD="${2:-}"
      shift 2
      ;;
    --timeout-ms)
      TIMEOUT_MS="${2:-}"
      shift 2
      ;;
    --hard-timeout-ms)
      HARD_TIMEOUT_MS="${2:-}"
      shift 2
      ;;
    --input)
      INPUT_PATH="${2:-/dev/null}"
      shift 2
      ;;
    --output)
      OUTPUT_PATH="${2:-/dev/null}"
      shift 2
      ;;
    --meta)
      META_PATH="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

if [ "$MODE" != "compile" ] && [ "$MODE" != "run" ]; then
  echo "Invalid mode: $MODE (expected compile or run)" >&2
  exit 2
fi

if [ -z "$CMD" ] || [ -z "$META_PATH" ]; then
  echo "Both --cmd and --meta are required" >&2
  exit 2
fi

if [ -z "$TIMEOUT_MS" ]; then
  if [ "$MODE" = "compile" ]; then
    TIMEOUT_MS=120000
  else
    TIMEOUT_MS=2000
  fi
fi

# Load environment profile if provided
if [ -f /env/profile.sh ]; then
  # shellcheck disable=SC1091
  . /env/profile.sh
fi

if [ "$MODE" = "compile" ]; then
  umask 000
fi

# Hydrate /judge from /opt/judge-base without clobbering mounted files
if [ -d /opt/judge-base ]; then
  shopt -s dotglob nullglob
  for item in /opt/judge-base/*; do
    base="$(basename "$item")"
    if [ "$base" = "node_modules" ] && [ -d "$item" ]; then
      if [ ! -e "/judge/node_modules" ] && [ ! -L "/judge/node_modules" ]; then
        ln -s "$item" "/judge/node_modules"
      fi
    else
      if [ ! -e "/judge/$base" ] && [ ! -L "/judge/$base" ]; then
        cp -a "$item" "/judge/$base"
      fi
    fi
  done
  shopt -u dotglob nullglob
fi

cd /judge || exit 1

if [ "$MODE" = "run" ]; then
  if [ -z "$HARD_TIMEOUT_MS" ]; then
    HARD_TIMEOUT_MS="$TIMEOUT_MS"
  fi
  if [ "$HARD_TIMEOUT_MS" -lt "$TIMEOUT_MS" ]; then
    HARD_TIMEOUT_MS="$TIMEOUT_MS"
  fi
  EFFECTIVE_TIMEOUT_MS="$HARD_TIMEOUT_MS"
  # Match soft stack limit to hard limit (set via docker --ulimit stack=...)
  HARD_STACK="$(ulimit -Hs 2>/dev/null || true)"
  if [ -n "$HARD_STACK" ]; then
    ulimit -s "$HARD_STACK" 2>/dev/null || true
  fi
else
  EFFECTIVE_TIMEOUT_MS="$TIMEOUT_MS"
fi

TIMEOUT_SEC="$(awk "BEGIN {printf \"%.3f\", ${EFFECTIVE_TIMEOUT_MS} / 1000}")"

TIME_FILE="/tmp/time_stats_$$.txt"
STDERR_FILE="/tmp/stderr_$$.txt"
rm -f "$TIME_FILE" "$STDERR_FILE"

START_MS="$(date +%s%3N)"
set +e
if [ "$MODE" = "run" ]; then
  /usr/bin/time -v -o "$TIME_FILE" \
    timeout -k 2s "${TIMEOUT_SEC}s" \
    bash -c "$CMD" < "$INPUT_PATH" > "$OUTPUT_PATH" 2> "$STDERR_FILE"
  EXIT_CODE=$?
else
  /usr/bin/time -v -o "$TIME_FILE" \
    timeout -k 2s "${TIMEOUT_SEC}s" \
    bash -c "$CMD" > "$STDERR_FILE" 2>&1
  EXIT_CODE=$?
fi
set -e
END_MS="$(date +%s%3N)"
WALL_MS=$((END_MS - START_MS))

PEAK_RSS_KB=0
if [ -f "$TIME_FILE" ]; then
  PARSED_RSS="$(grep -i "Maximum resident set size" "$TIME_FILE" | awk -F: '{gsub(/[^0-9]/, "", $2); print $2}' | head -n 1 || true)"
  if [ -n "$PARSED_RSS" ]; then
    PEAK_RSS_KB="$PARSED_RSS"
  fi
fi

KILLED=false
if [ "$EXIT_CODE" -eq 124 ]; then
  KILLED=true
elif [ "$EXIT_CODE" -eq 137 ] && [ "$WALL_MS" -ge $((EFFECTIVE_TIMEOUT_MS - 200)) ]; then
  KILLED=true
fi

STDERR_TAIL=""
if [ -f "$STDERR_FILE" ]; then
  STDERR_TAIL="$(tail -c 4096 "$STDERR_FILE" || true)"
fi

mkdir -p "$(dirname "$META_PATH")"
jq -n \
  --argjson exit_code "$EXIT_CODE" \
  --argjson wall_ms "$WALL_MS" \
  --argjson peak_rss_kb "$PEAK_RSS_KB" \
  --argjson timed_out "$KILLED" \
  --argjson killed "$KILLED" \
  --arg stderr_tail "$STDERR_TAIL" \
  '{
    exit_code: $exit_code,
    wall_ms: $wall_ms,
    peak_rss_kb: $peak_rss_kb,
    timed_out: $timed_out,
    killed: $killed,
    stderr_tail: $stderr_tail
  }' > "$META_PATH"

rm -f "$TIME_FILE" "$STDERR_FILE"
exit 0
