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
{
  "type": "module"
}
EOF
