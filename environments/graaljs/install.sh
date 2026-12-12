#!/usr/bin/env bash
set -euo pipefail

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  amd64) GRAAL_ARCH="amd64" ;;
  arm64) GRAAL_ARCH="aarch64" ;;
  *)
    echo "Unsupported architecture for graaljs: $ARCH" >&2
    exit 1
    ;;
esac

RELEASE_JSON="$(curl -fsSL https://api.github.com/repos/oracle/graaljs/releases/latest)"
GRAAL_URL="$(printf '%s' "$RELEASE_JSON" | jq -r --arg arch "$GRAAL_ARCH" '
  .assets[]
  | select(.name | test("^graalnode[0-9]*-community-.*-linux-" + $arch + "\\.tar\\.gz$"))
  | .browser_download_url
' | head -n 1)"

if [ -z "$GRAAL_URL" ] || [ "$GRAAL_URL" = "null" ]; then
  echo "Failed to find graalnode community release tarball for linux-${GRAAL_ARCH}" >&2
  exit 1
fi

curl -fsSL "$GRAAL_URL" -o /tmp/graalnode.tar.gz
mkdir -p /opt/graaljs
tar -xzf /tmp/graalnode.tar.gz -C /opt/graaljs --strip-components=1
rm -f /tmp/graalnode.tar.gz
chmod -R a+rX /opt/graaljs

export PATH="/opt/graaljs/bin:$PATH"
node --version
npm --version

npm install -g typescript

# Install AtCoder JS/TS libraries + @ayaexptech/arcane into /opt/judge-base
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
