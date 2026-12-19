#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) NODE_ARCH="x64" ;;
  arm64) NODE_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture for tsn: $ARCH" >&2
    exit 1
    ;;
esac

# Install tsn prebuilt release into /opt/tsn with launcher in /usr/local/bin
curl -fsSL https://tsn.build/install.sh -o /tmp/tsn-install.sh
TSN_VERSION="v0.5.3" TSN_INSTALL_DIR=/opt/tsn TSN_BIN_DIR=/usr/local/bin sh /tmp/tsn-install.sh
rm -f /tmp/tsn-install.sh
chmod -R a+rX /opt/tsn
chmod a+rx /usr/local/bin/tsn

tsn --version
gcc --version

# Install Node.js 24 LTS to populate /opt/judge-base/node_modules
NODE_TARBALL="$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o "node-v24\.[0-9.]*-linux-${NODE_ARCH}\.tar\.xz" | head -n 1)"
if [ -z "$NODE_TARBALL" ]; then
  echo "Failed to resolve Node.js v24 tarball for ${NODE_ARCH}" >&2
  exit 1
fi
curl -fsSL "https://nodejs.org/dist/latest-v24.x/${NODE_TARBALL}" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz

# Install AtCoder JS/TS libraries into /opt/judge-base for tsn build-time resolution
mkdir -p /opt/judge-base
cat <<'EOF' > /opt/judge-base/package.json
{}
EOF
cd /opt/judge-base
npm install --no-audit --no-fund \
  ac-library-js@0.1.1 \
  data-structure-typed@2.0.4 \
  immutable@5.1.3 \
  lodash@4.17.21 \
  mathjs@14.7.0 \
  tstl@3.0.0 \
  @types/lodash@4.17.20 \
  @types/node@24.2.0
npm install --no-audit --no-fund --registry=https://npm.jsr.io @jsr/ayaexptech__arcane
node -e '
const fs = require("fs");
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const ver = pkg.dependencies["@jsr/ayaexptech__arcane"];
if (ver) {
  pkg.dependencies["@ayaexptech/arcane"] = `npm:@jsr/ayaexptech__arcane@${ver}`;
  fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
}
'
if [ -d node_modules/@jsr/ayaexptech__arcane ] && [ ! -e node_modules/@ayaexptech/arcane ]; then
  mkdir -p node_modules/@ayaexptech
  ln -s ../@jsr/ayaexptech__arcane node_modules/@ayaexptech/arcane
fi
