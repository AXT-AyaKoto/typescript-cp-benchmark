#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64|arm64) ;;
  *)
    echo "Unsupported architecture for porffor: $ARCH" >&2
    exit 1
    ;;
esac

apt-get update && apt-get install -y --no-install-recommends \
  clang \
  && rm -rf /var/lib/apt/lists/*

curl -fsSL https://porffor.dev/install.sh | sh

mkdir -p /opt/porffor/bin
if [ -d /root/.porffor ]; then
  cp -a /root/.porffor/. /opt/porffor/
fi
if [ -x /root/.local/bin/porf ] && [ ! -e /usr/local/bin/porf ]; then
  cp -a /root/.local/bin/porf /usr/local/bin/porf
  chmod a+rx /usr/local/bin/porf
fi
if [ -x /opt/porffor/porf ] && [ ! -e /usr/local/bin/porf ]; then
  ln -s /opt/porffor/porf /usr/local/bin/porf
fi
if [ -x /opt/porffor/bin/porf ] && [ ! -e /usr/local/bin/porf ]; then
  ln -s /opt/porffor/bin/porf /usr/local/bin/porf
fi
chmod -R a+rX /opt/porffor

export PATH="/opt/porffor:/opt/porffor/bin:/usr/local/bin:$PATH"
command -v porf >/dev/null 2>&1 || {
  echo "porf binary not found after installation" >&2
  exit 1
}
porf --version || true
