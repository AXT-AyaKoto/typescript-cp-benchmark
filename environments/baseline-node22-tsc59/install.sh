#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) NODE_ARCH="x64" ;;
  arm64) NODE_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture: $ARCH" >&2
    exit 1
    ;;
esac

NODE_VERSION="v22.19.0"
NODE_DIST="node-${NODE_VERSION}-linux-${NODE_ARCH}"
curl -fsSL "https://nodejs.org/dist/${NODE_VERSION}/${NODE_DIST}.tar.xz" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz

npm install -g typescript@5.9.2

mkdir -p /opt/judge-base
cd /opt/judge-base

cat <<'EOF' > /opt/judge-base/package.json
{
  "name": "judge-base",
  "private": true
}
EOF

npm install --no-audit --no-fund \
  ac-library-js@0.1.1 \
  data-structure-typed@2.0.4 \
  immutable@5.1.3 \
  lodash@4.17.21 \
  mathjs@14.7.0 \
  tstl@3.0.0 \
  @types/lodash@4.17.20 \
  @types/node@24.2.0

npx --yes jsr add @ayaexptech/arcane
