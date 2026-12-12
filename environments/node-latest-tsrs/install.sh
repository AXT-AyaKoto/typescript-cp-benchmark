#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64)
    NODE_ARCH="x64"
    TSRS_ARCH="x64"
    ;;
  arm64)
    NODE_ARCH="arm64"
    TSRS_ARCH="arm64"
    ;;
  *)
    echo "Unsupported architecture: $ARCH" >&2
    exit 1
    ;;
esac

NODE_VERSION="$(curl -fsSL https://nodejs.org/dist/index.json | jq -r '[.[] | select(.lts != false)][0].version')"
if [ -z "$NODE_VERSION" ] || [ "$NODE_VERSION" = "null" ]; then
  echo "Failed to resolve latest Node.js LTS version" >&2
  exit 1
fi

NODE_DIST="node-${NODE_VERSION}-linux-${NODE_ARCH}"
curl -fsSL "https://nodejs.org/dist/${NODE_VERSION}/${NODE_DIST}.tar.xz" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz

npm install -g tsrs "@ts-rs/linux-${TSRS_ARCH}-gnu"

mkdir -p /opt/judge-base
cd /opt/judge-base

cat <<'EOF' > /opt/judge-base/package.json
{
  "name": "judge-base",
  "private": true
}
EOF

cat <<'EOF' > /opt/judge-base/tsconfig.json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "NodeNext",
    "moduleResolution": "nodenext",
    "types": ["node"],
    "strict": false,
    "noEmitOnError": true,
    "skipLibCheck": true
  },
  "include": ["Main.ts"]
}
EOF

npm install --no-audit --no-fund \
  ac-library-js \
  data-structure-typed \
  immutable \
  lodash \
  mathjs \
  tstl \
  @types/lodash \
  @types/node

npx --yes jsr add @ayaexptech/arcane
