#!/usr/bin/env bash
set -euo pipefail

export BUN_INSTALL="/opt/bun"
curl -fsSL https://bun.sh/install | bash
ln -sf /opt/bun/bin/bun /usr/local/bin/bun
ln -sf /opt/bun/bin/bunx /usr/local/bin/bunx

bun add -g @typescript/native-preview

mkdir -p /opt/judge-base
cd /opt/judge-base

cat <<'EOF' > /opt/judge-base/package.json
{
  "name": "judge-base",
  "private": true,
  "type": "module"
}
EOF

bun add \
  ac-library-js \
  data-structure-typed \
  immutable \
  lodash \
  mathjs \
  tstl \
  @types/lodash \
  @types/node

bunx jsr add @ayaexptech/arcane
