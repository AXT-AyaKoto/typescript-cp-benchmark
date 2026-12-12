#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64|arm64) ;;
  *)
    echo "Unsupported architecture for antjs: $ARCH" >&2
    exit 1
    ;;
esac

curl -fsSL https://antjs.org/install | bash

mkdir -p /opt/ant/bin
for candidate in /root/.ant/bin/ant /root/.local/bin/ant /usr/local/bin/ant; do
  if [ -x "$candidate" ]; then
    cp -a "$candidate" /opt/ant/bin/ant
    break
  fi
done
if [ ! -x /usr/local/bin/ant ] && [ -x /opt/ant/bin/ant ]; then
  ln -s /opt/ant/bin/ant /usr/local/bin/ant
fi
chmod -R a+rX /opt/ant

export PATH="/opt/ant/bin:/usr/local/bin:$PATH"
ant --version

# Install AtCoder JS/TS libraries into /opt/judge-base
mkdir -p /opt/judge-base
cat <<'EOF' > /opt/judge-base/package.json
{
  "type": "module"
}
EOF
cd /opt/judge-base
ant add \
  ac-library-js@0.1.1 \
  data-structure-typed@2.0.4 \
  immutable@5.1.3 \
  lodash@4.17.21 \
  mathjs@14.7.0 \
  tstl@3.0.0 \
  @types/lodash@4.17.20 \
  @types/node@24.2.0 || true
cat <<'EOF' > /opt/judge-base/.npmrc
@jsr:registry=https://npm.jsr.io
EOF
ant add @jsr/ayaexptech__arcane || true
if [ -d node_modules/@jsr/ayaexptech__arcane ] && [ ! -e node_modules/@ayaexptech/arcane ]; then
  mkdir -p node_modules/@ayaexptech
  ln -s ../@jsr/ayaexptech__arcane node_modules/@ayaexptech/arcane
fi
