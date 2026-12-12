#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) NODE_ARCH="x64" ;;
  arm64) NODE_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture for static-hermes: $ARCH" >&2
    exit 1
    ;;
esac

apt-get update && apt-get install -y --no-install-recommends \
  cmake \
  libicu-dev \
  libreadline-dev \
  ninja-build \
  tzdata \
  && rm -rf /var/lib/apt/lists/*

# Install Node.js 24 LTS + TypeScript for stripping TS types to Main.js before shermes
NODE_TARBALL="$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o "node-v24\.[0-9.]*-linux-${NODE_ARCH}\.tar\.xz" | head -n 1)"
if [ -z "$NODE_TARBALL" ]; then
  echo "Failed to resolve Node.js v24 tarball for ${NODE_ARCH}" >&2
  exit 1
fi
curl -fsSL "https://nodejs.org/dist/latest-v24.x/${NODE_TARBALL}" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz
npm install -g typescript

# Build Static Hermes (shermes) from facebook/hermes static_h branch
git clone --depth 1 --branch static_h https://github.com/facebook/hermes.git /tmp/hermes-static
cmake -S /tmp/hermes-static -B /tmp/hermes-static/build_release -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/hermes-static/build_release --target shermes-dep --parallel "$(nproc)"

mkdir -p /opt/static-hermes/bin /opt/static-hermes/lib /opt/static-hermes/tools/shermes
cp -a /tmp/hermes-static/build_release/bin/shermes /opt/static-hermes/bin/
if [ -d /tmp/hermes-static/build_release/tools/shermes ]; then
  cp -a /tmp/hermes-static/build_release/tools/shermes/. /opt/static-hermes/tools/shermes/
fi
if [ -d /tmp/hermes-static/build_release/lib ]; then
  cp -a /tmp/hermes-static/build_release/lib/. /opt/static-hermes/lib/
fi
chmod -R a+rX /opt/static-hermes
rm -rf /tmp/hermes-static

/opt/static-hermes/bin/shermes --version || true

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
  @types/node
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
