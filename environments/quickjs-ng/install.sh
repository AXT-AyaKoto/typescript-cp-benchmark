#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) NODE_ARCH="x64" ;;
  arm64) NODE_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture for quickjs-ng: $ARCH" >&2
    exit 1
    ;;
esac

apt-get update && apt-get install -y --no-install-recommends \
  cmake \
  ninja-build \
  && rm -rf /var/lib/apt/lists/*

# Install Node.js 24 LTS + TypeScript for transpiling Main.ts -> Main.js
NODE_TARBALL="$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o "node-v24\.[0-9.]*-linux-${NODE_ARCH}\.tar\.xz" | head -n 1)"
if [ -z "$NODE_TARBALL" ]; then
  echo "Failed to resolve Node.js v24 tarball for ${NODE_ARCH}" >&2
  exit 1
fi
curl -fsSL "https://nodejs.org/dist/latest-v24.x/${NODE_TARBALL}" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz
npm install -g typescript

# Build QuickJS-NG from source
git clone --depth 1 https://github.com/quickjs-ng/quickjs.git /tmp/quickjs-ng
cmake -S /tmp/quickjs-ng -B /tmp/quickjs-ng/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/quickjs-ng/build --parallel "$(nproc)"
cp -a /tmp/quickjs-ng/build/qjs /usr/local/bin/qjs
chmod +x /usr/local/bin/qjs
rm -rf /tmp/quickjs-ng

qjs --help | head -n 2 || true

mkdir -p /opt/judge-base
cat <<'EOF' > /opt/judge-base/package.json
{
  "type": "module"
}
EOF
