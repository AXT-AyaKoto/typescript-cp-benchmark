#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) NODE_ARCH="x64" ;;
  arm64) NODE_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture for perry: $ARCH" >&2
    exit 1
    ;;
esac

apt-get update && apt-get install -y --no-install-recommends \
  clang \
  lld \
  && rm -rf /var/lib/apt/lists/*

# Install Node.js 24 LTS for npm-based @perryts/perry installation
NODE_TARBALL="$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o "node-v24\.[0-9.]*-linux-${NODE_ARCH}\.tar\.xz" | head -n 1)"
if [ -z "$NODE_TARBALL" ]; then
  echo "Failed to resolve Node.js v24 tarball for ${NODE_ARCH}" >&2
  exit 1
fi
curl -fsSL "https://nodejs.org/dist/latest-v24.x/${NODE_TARBALL}" -o /tmp/node.tar.xz
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
rm -f /tmp/node.tar.xz

# Install Perry via npm (fallback to upstream installer if npm package fails)
if ! npm install -g @perryts/perry; then
  curl -fsSL https://raw.githubusercontent.com/PerryTS/perry/main/packaging/install.sh | sh
  if [ -d /root/.perry/bin ]; then
    cp -a /root/.perry/bin/* /usr/local/bin/
    chmod -R a+rX /usr/local/bin/perry*
  fi
fi

perry --version || perry doctor || true

mkdir -p /opt/judge-base
cat <<'EOF' > /opt/judge-base/package.json
{
  "type": "module"
}
EOF
