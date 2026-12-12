#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) TSRS_ARCH="x64" ;;
  arm64) TSRS_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture: $ARCH" >&2
    exit 1
    ;;
esac

export BUN_INSTALL="/opt/bun"
curl -fsSL https://bun.sh/install | bash
ln -sf /opt/bun/bin/bun /usr/local/bin/bun
ln -sf /opt/bun/bin/bunx /usr/local/bin/bunx

bun add -g tsrs "@ts-rs/linux-${TSRS_ARCH}-gnu"

mkdir -p /opt/judge-base
cd /opt/judge-base

cat <<'EOF' > /opt/judge-base/package.json
{
  "name": "judge-base",
  "private": true,
  "type": "module"
}
EOF

cat <<'EOF' > /opt/judge-base/tsconfig.json
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "ESNext",
    "moduleDetection": "force",
    "moduleResolution": "bundler",
    "types": ["node"],
    "strict": false,
    "verbatimModuleSyntax": true,
    "noEmitOnError": true,
    "skipLibCheck": true
  },
  "include": ["Main.ts"]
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
