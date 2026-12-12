#!/usr/bin/env bash
set -euo pipefail

export BUN_INSTALL="/opt/bun"
curl -fsSL https://bun.sh/install | bash -s "bun-v1.2.21"
ln -sf /opt/bun/bin/bun /usr/local/bin/bun
ln -sf /opt/bun/bin/bunx /usr/local/bin/bunx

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
  typescript@5.9.2 \
  ac-library-js@0.1.1 \
  data-structure-typed@2.0.4 \
  immutable@5.1.3 \
  lodash@4.17.21 \
  mathjs@14.7.0 \
  tstl@3.0.0 \
  @types/lodash@4.17.20 \
  @types/node@24.2.0

bunx jsr add @ayaexptech/arcane
