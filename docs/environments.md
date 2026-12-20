# ベンチマーク対象環境一覧

このリポジトリでは、AtCoder 2025/10 仕様のベースラインから最新のコンパイラ・直接実行・AOT ネイティブコンパイラ・独自ランタイムまで、カテゴリ A〜E の全 20 環境を定義しています。

## カテゴリ一覧

- **A. `baseline`**: 現行 AtCoder 2025/10 言語アップデート準拠環境（2 環境）
- **B. `compiler-upgrade`**: Node.js / Bun のバージョンアップおよび `tsgo` / `tsrs` によるコンパイル刷新枠（6 環境）
- **C. `direct` / `aot`**: コンパイル省略の直接実行枠および Bun 単一バイナリ化（3 環境）
- **D. `aot`**: TypeScript / JavaScript のネイティブ AOT コンパイラ枠（6 環境）
- **E. `alternative`**: 独自 JIT・非 JIT 軽量インタプリタ・JVM 系エンジン枠（3 環境）

---

## 全 20 環境の詳細

### A. ベースライン（`baseline`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| `baseline-node22-tsc59` | `tsc 5.9.2` + `Node.js 22.19.0` | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --noEmitOnError` | `sh /env/node.sh {memory:kb} Main.js ONLINE_JUDGE ATCODER` | 公式 `node.sh` で `--max-old-space-size` 等を設定。`package.json` は `"type": "module"` を省略（CJS 出力により `data-structure-typed` の ESM 不具合を回避しつつ Node 22 の `require(esm)` で `@ayaexptech/arcane` を読み込み） |
| `baseline-bun12-tsc59` | `tsc 5.9.2` + `Bun 1.2.21` | `bun x --bun tsc Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | `--network=none` でも動くよう `typescript@5.9.2` を `/opt/judge-base` に導入（AtCoder 2025/10 準拠のため JSC スタック上限はデフォルト） |

### B. コンパイラ・ランタイム更新枠（`compiler-upgrade`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| `node-latest-tsc` | `tsc@latest` + Node.js Latest LTS | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --noEmitOnError --skipLibCheck` | `node --stack-size={memory:kb} Main.js` | `nodejs.org/dist/index.json` から最新 LTS を取得（`x64` / `arm64`）。`typescript@latest`（7.0.2）はネイティブ Go コンパイラを同梱しており `tsgo` と同等のコンパイル速度（`--types node --skipLibCheck` 指定・`"type": "module"` 省略、`--stack-size={memory:kb}` で深い再帰に対応） |
| `bun-latest-tsc` | `tsc@latest` + Bun Latest | `bun x --bun tsc Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --types node --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | 最新 Bun + 最新 `typescript`（`--types node` 指定、`BUN_JSC_maxPerThreadStackUsage = "1073741824"`（1 GiB）設定） |
| `node-latest-tsgo` | `tsgo` (`@typescript/native-preview`) + Node.js Latest LTS | `tsgo Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --noEmitOnError --skipLibCheck` | `node --stack-size={memory:kb} Main.js` | Go 製 TypeScript 7 コンパイラによるコンパイル時間検証（`--types node --skipLibCheck` 指定・`"type": "module"` 省略、`--stack-size={memory:kb}` 指定） |
| `bun-latest-tsgo` | `tsgo` (`@typescript/native-preview`) + Bun Latest | `bun --bun /opt/bun/bin/tsgo Main.ts --lib ESNext --target ESNext --module ESNext --moduleDetection force --moduleResolution bundler --types node --verbatimModuleSyntax --noEmitOnError --skipLibCheck` | `bun Main.js --no-install` | `profile.sh` で `/opt/bun/bin` を `PATH` に追加（`--types node` 指定、`bun --bun` で実行、`BUN_JSC_maxPerThreadStackUsage = "1073741824"`（1 GiB）設定） |
| `node-latest-tsrs` | `tsrs` (`oxc-project/tsrs`) + Node.js Latest LTS | `tsrs -p .` | `node --stack-size={memory:kb} Main.js` | Rust 製コンパイラ。`tsrs` + `@ts-rs/linux-{x64,arm64}-gnu` + `tsconfig.json`（`"strict": false`）を導入、`--stack-size={memory:kb}` 指定 |
| `bun-latest-tsrs` | `tsrs` (`oxc-project/tsrs`) + Bun Latest | `bun --bun /opt/bun/bin/tsrs -p .` | `bun Main.js --no-install` | 同上（`tsconfig.json` `"strict": false`、Bun 実行、`bun --bun` で起動、`BUN_JSC_maxPerThreadStackUsage = "1073741824"`（1 GiB）設定） |

### C. ランタイム直接実行・バンドル枠（`direct` / `aot`）

| 環境 ID | カテゴリ | 構成 | コンパイルコマンド | 実行コマンド | 備考 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `bun-latest-direct` | `direct` | Bun Latest | （なし） | `bun Main.ts --no-install` | コンパイルステップを省略し `.ts` を直接実行（`BUN_JSC_maxPerThreadStackUsage = "1073741824"`（1 GiB）設定） |
| `bun-latest-aot` | `aot` | Bun Latest (`bun build --compile --aot`) | `bun build --compile --aot Main.ts --outfile /judge/main` | `./main` | Bun の AOT コンパイラ（`bun compile` 相当）により JIT を含まないネイティブ機械語の単一実行バイナリを生成して実行（`BUN_JSC_maxPerThreadStackUsage = "1073741824"`（1 GiB）設定により AtCoder の Node/Deno 相当 1 GiB スタック上限に揃え、`abc448-d` 等の深い再帰に対応） |
| `node-latest-strip` | `direct` | Node.js Latest LTS | （なし） | `node --stack-size={memory:kb} Main.ts` | ネイティブ Type Stripping（`--stack-size={memory:kb}` 指定）。実行時型チェックなし、`enum` / `namespace` / parameter properties 非対応、`node_modules` 内の未コンパイル `.ts` は `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` となる（JSR npm 互換パッケージは事前トランスパイル済み `.js` を配布するため `sample-libs` を含む `5/5 AC` を確認） |

### D. AOT ネイティブコンパイラ枠（`aot`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | アーキテクチャ / 互換性の注意点 |
| :--- | :--- | :--- | :--- | :--- |
| `perry` | Perry (`@perryts/perry`) | `perry compile Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。`/opt/judge-base/node_modules` 導入済み（外部パッケージ未解決による `CE` を解消）。`node:fs`（`readFileSync("/dev/stdin")`）はネイティブ実装あり（検証では `cpu-loop`/`graph-bfs`/`io-heavy` が `AC`、`bigint`/`practice2-f` が `TLE`、`sample-libs` が AOT 言語制約により `CE`） |
| `scriptc` | scriptc (`scriptc` / `vercel-labs/scriptc`) | `scriptc build Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。外部ライブラリは導入済みだが部分対応（検証では pure-TS 4 問が `AC`、`sample-libs` が上流制約 `SC1090` により `CE`） |
| `porffor` | Porffor (`porf`) | `porf Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応。`/opt/judge-base/node_modules` 導入済み。`node:fs` は部分対応（検証では `cpu-loop`/`graph-bfs`/`io-heavy` が `AC`、`bigint` が `TLE`、`practice2-f`/`sample-libs` が AOT 言語制約により `CE`） |
| `static-hermes` | Static Hermes (`shermes`) | `tsc Main.ts --target ESNext --module ESNext --moduleResolution bundler --types node --skipLibCheck --noEmitOnError && shermes -O -o Main Main.js` | `./Main` | `amd64` / `arm64`（ソースビルド）。`/opt/judge-base/node_modules` と `--types node --skipLibCheck` により `tsc` 段階の型チェックは通過し、`shermes` / `node:fs` 非対応が正しく評価される構成 |
| `tsn-forge` | tsn `0.5.3` (Forge Backend) | `tsn build --backend forge Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応（プリビルド）。`/opt/judge-base/node_modules` 導入済み。Forge ネイティブバックエンドで高速ビルド（検証では `11/16 AC`、3 問 `TLE`（出力一致）、`abc445-d` が `TS7053`、`sample-libs` が `TSN2099` により `CE`） |
| `tsn-gcc` | tsn `0.5.3` (C / GCC Backend) | `tsn build --release Main.ts -o Main` | `./Main` | `amd64` / `arm64` 対応（プリビルド + `gcc`）。`/opt/judge-base/node_modules` 導入済み。C コード生成 + `gcc` 最適化ビルド（検証では `11/16 AC`、3 問 `TLE`（出力一致）、`abc445-d` が `TS7053`、`sample-libs` が `TSN2099` により `CE`） |

### E. 独自・軽量・別系統ランタイム枠（`alternative`）

| 環境 ID | 構成 | コンパイルコマンド | 実行コマンド | アーキテクチャ / 互換性の注意点 |
| :--- | :--- | :--- | :--- | :--- |
| `antjs` | Ant.js (`ant`) | （なし） | `ant Main.ts` | `amd64` / `arm64` 対応。`node:fs` 対応。外部ライブラリ + `@jsr/ayaexptech__arcane` を導入（検証では pure-TS 4 問が `AC`、`sample-libs` はランタイム互換性により `RE`） |
| `quickjs-ng` | QuickJS-NG (`tsc` + `qjs`) | `tsc Main.ts --target ESNext --module ESNext --moduleResolution bundler --types node --skipLibCheck` | `qjs --std Main.js` | `amd64` / `arm64`（ソースビルド）。`/opt/judge-base/node_modules` と `--types node --skipLibCheck` により `tsc` は全問通過し、`qjs` 実行時の `node:fs` 非対応が `RE` として正確に記録される（検証では `6/6` コンパイル成功、`6/6 RE`） |
| `graaljs` | GraalJS / GraalNode (`tsc` + `graalnode`) | `tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --types node --skipLibCheck --noEmitOnError` | `node Main.js` | `amd64` / `aarch64` (`arm64`) 対応。リダイレクト + `expanded_assets` 解析で `api.github.com` のレート制限を回避。`graalnode` により `node:fs` および全外部ライブラリに対応（検証では `6/6` コンパイル成功、`3/6 AC`、`practice2-f`/`io-heavy`/`libs` は `TLE`） |

## マルチアーキテクチャ（`arm64` / `amd64`）に関する補足

- ローカル（Apple Silicon Mac + OrbStack）ではデフォルトで `linux/arm64` イメージがビルドされます。
- GitHub Actions（`ubuntu-24.04`）などの本番相当計測は `linux/amd64` で実行されます。
- 各環境の `install.sh` は `uname -m`（または `dpkg --print-architecture`）で `x86_64` / `aarch64` を判別して適切なバイナリを取得するよう実装されています。ローカルから `amd64` を検証したい場合は `--platform linux/amd64` を指定できます（QEMU エミュレーションが介入するため速度比較には向きません）。
