# ベンチマーク対象環境一覧

このリポジトリでは、AtCoder 2025/10 仕様のベースラインから最新のコンパイラ・直接実行・AOT ネイティブコンパイラ・独自ランタイムまで、カテゴリ A〜E の全 18 環境を定義しています。

## カテゴリ一覧

- **A. `baseline`**: 現行 AtCoder 2025/10 言語アップデート準拠環境（2 環境）
- **B. `compiler-upgrade`**: Node.js / Bun のバージョンアップおよび `tsgo` / `tsrs` によるコンパイル刷新枠（6 環境）
- **C. `direct` / `aot`**: コンパイル省略の直接実行枠および Bun 単一バイナリ化（3 環境）
- **D. `aot`**: TypeScript / JavaScript のネイティブ AOT コンパイラ枠（4 環境）
- **E. `alternative`**: 独自 JIT・非 JIT 軽量インタプリタ・JVM 系エンジン枠（3 環境）

---

## 全 18 環境の詳細

### A. ベースライン（`baseline`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| `baseline-node22-tsc59` | `tsc 5.9.2` + `Node.js 22.19.0` | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --noEmitOnError` | `sh /env/node.sh {memory:kb} Main.js ONLINE_JUDGE ATCODER` | 公式 `node.sh` で `--max-old-space-size` 等を設定。`package.json` は `"type": "module"` を省略（CJS 出力により `data-structure-typed` の ESM 不具合を回避しつつ Node 22 の `require(esm)` で `@ayaexptech/arcane` を読み込み） |
| `baseline-bun12-tsc59` | `tsc 5.9.2` + `Bun 1.2.21` | `bun x --bun tsc Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | `--network=none` でも動くよう `typescript@5.9.2` を `/opt/judge-base` に導入 |

### B. コンパイラ・ランタイム更新枠（`compiler-upgrade`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| `node-latest-tsc` | `tsc@latest` + Node.js Latest LTS | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --noEmitOnError` | `node Main.js` | `nodejs.org/dist/index.json` から最新 LTS を取得（`x64` / `arm64`）。TS 6.0+ 向けに `--types node` 指定・`"type": "module"` 省略 |
| `bun-latest-tsc` | `tsc@latest` + Bun Latest | `bun x --bun tsc Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --types node --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | 最新 Bun + 最新 `typescript`（`--types node` 指定） |
| `node-latest-tsgo` | `tsgo` (`@typescript/native-preview`) + Node.js Latest LTS | `tsgo Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --noEmitOnError` | `node Main.js` | Go 製 TypeScript 7 コンパイラによるコンパイル時間検証（`--types node` 指定・`"type": "module"` 省略） |
| `bun-latest-tsgo` | `tsgo` (`@typescript/native-preview`) + Bun Latest | `bun --bun /opt/bun/bin/tsgo Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --types node --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | `profile.sh` で `/opt/bun/bin` を `PATH` に追加（`--types node` 指定、`bun --bun` で実行） |
| `node-latest-tsrs` | `tsrs` (`oxc-project/tsrs`) + Node.js Latest LTS | `tsrs -p .` | `node Main.js` | Rust 製コンパイラ。`tsrs` + `@ts-rs/linux-{x64,arm64}-gnu` + `tsconfig.json` を導入 |
| `bun-latest-tsrs` | `tsrs` (`oxc-project/tsrs`) + Bun Latest | `bun --bun /opt/bun/bin/tsrs -p .` | `bun Main.js --no-install` | 同上（Bun 実行、`bun --bun` で起動） |

### C. ランタイム直接実行・バンドル枠（`direct` / `aot`）

| 環境 ID | カテゴリ | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `bun-latest-direct` | `direct` | Bun Latest | （なし） | `bun Main.ts --no-install` | コンパイルステップを省略し `.ts` を直接実行 |
| `bun-latest-aot` | `aot` | Bun Latest (`bun build --compile`) | `bun build --compile Main.ts --outfile /judge/main` | `./main` | JSC 内蔵の単一実行バイナリを生成して実行 |
| `node-latest-strip` | `direct` | Node.js Latest LTS | （なし） | `node Main.ts` | ネイティブ Type Stripping。実行時型チェックなし、`enum` / `namespace` / parameter properties 非対応、`node_modules` 内の未コンパイル `.ts` は `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` となる（JSR npm 互換パッケージは事前トランスパイル済み `.js` を配布するため `sample-libs` を含む `5/5 AC` を確認） |

### D. AOT ネイティブコンパイラ枠（`aot`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | アーキテクチャ / 互換性の注意点 |
| :--- | :--- | :--- | :--- | :--- |
| `perry` | Perry (`@perryts/perry`) | `perry compile Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。実験的 AOT サブセットのため外部 npm/JSR ライブラリは除外。`node:fs`（`readFileSync("/dev/stdin")`）はネイティブ実装あり（検証では `cpu-loop`/`graph-bfs`/`io-heavy` が `AC`、`bigint` が `TLE`、`libs` が `CE`） |
| `scriptc` | scriptc (`scriptc` / `vercel-labs/scriptc`) | `scriptc build Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。外部ライブラリは導入済みだが部分対応（検証では pure-TS 4 問が `AC`、`sample-libs` が上流制約 `SC1090` により `CE`） |
| `porffor` | Porffor (`porf`) | `porf Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。外部ライブラリは除外。`node:fs` は部分対応（検証では `cpu-loop`/`graph-bfs`/`io-heavy` が `AC`、`bigint` が `TLE`、`libs` が `CE`） |
| `static-hermes` | Static Hermes (`shermes`) | `tsc Main.ts --target ESNext --module ESNext --moduleResolution bundler --skipLibCheck --noEmitOnError && shermes -O -o Main Main.js` | `./Main` | `amd64` / `arm64`（ソースビルド）。Node.js ランタイム非搭載のため外部ライブラリ除外。`node:fs` 非対応のため `SPEC.md` 規約の `Main.ts` は `CE` / `RE` となる見込み |

### E. 独自・軽量・別系統ランタイム枠（`alternative`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | アーキテクチャ / 互換性の注意点 |
| :--- | :--- | :--- | :--- | :--- |
| `antjs` | Ant.js (`ant`) | （なし） | `ant Main.ts` | `amd64` / `arm64` 対応。`node:fs` 対応。外部ライブラリ + `@jsr/ayaexptech__arcane` を導入（検証では pure-TS 4 問が `AC`、`sample-libs` はランタイム互換性により `RE`） |
| `quickjs-ng` | QuickJS-NG (`tsc` + `qjs`) | `tsc Main.ts --target ESNext --module ESNext --moduleResolution bundler --skipLibCheck` | `qjs --std Main.js` | `amd64` / `arm64`（ソースビルド）。外部ライブラリ除外。`node:fs` 非対応（`qjs` 独自 API のため）につき `SPEC.md` 規約の `Main.ts` は `5/5 CE` |
| `graaljs` | GraalJS / GraalNode (`tsc` + `graalnode`) | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --skipLibCheck --noEmitOnError` | `node Main.js` | `amd64` / `aarch64` (`arm64`) 対応。`graalnode` により `node:fs` および全外部ライブラリに対応（`package.json` は `"type": "module"` を省略、`--types node --skipLibCheck` 指定；検証では全 5 問コンパイル成功・3/5 `AC`、`io-heavy`/`libs` は `TLE`） |

## マルチアーキテクチャ（`arm64` / `amd64`）に関する補足

- ローカル（Apple Silicon Mac + OrbStack）ではデフォルトで `linux/arm64` イメージがビルドされます。
- GitHub Actions（`ubuntu-24.04`）などの本番相当計測は `linux/amd64` で実行されます。
- 各環境の `install.sh` は `uname -m`（または `dpkg --print-architecture`）で `x86_64` / `aarch64` を判別して適切なバイナリを取得するよう実装されています。ローカルから `amd64` を検証したい場合は `--platform linux/amd64` を指定できます（QEMU エミュレーションが介入するため速度比較には向きません）。
