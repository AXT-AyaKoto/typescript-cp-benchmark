# 使い方・拡張ガイド

このドキュメントでは、ローカル（macOS + OrbStack）および GitHub Actions での実行手順、CLI オプションの仕様、新しい環境・ベンチマーク問題を追加する手順を解説します。

---

## 1. ローカルでの実行（macOS Apple Silicon + OrbStack）

### 前提条件

- **OrbStack**（または Docker Desktop 等の Docker 互換 CLI が動作すること）
- **Bun**（推奨）または **Node.js**（`scripts/bench.ts` と `scripts/report.ts` の実行用）

### 基本コマンド

```bash
# 全環境・全問題を計測
bun run bench

# 特定の環境・問題だけ指定して高速に計測
bun run bench --env baseline-node22-tsc59,node-latest-tsgo --problem sample-io-heavy --runs 3

# ビルドのみ確認（計測は行わない）
bun run bench --build-only

# 既存の raw.json からレポートのみ再生成
bun run report results/2026-12-12T00-00-00Z/raw.json
```

> [!NOTE]
> `bun run` が環境依存のサンドボックス制約などで使えない場合は、`node scripts/bench.ts ...` や `node scripts/report.ts ...` で直接実行できます。

### `scripts/bench.ts` 全 CLI オプション

| オプション | デフォルト | 説明 |
| :--- | :--- | :--- |
| `--env <id1,id2>` | すべて | 計測対象の環境 ID をカンマ区切りで指定（複数回指定可） |
| `--problem <id1,id2>` | すべて | 計測対象の問題 ID をカンマ区切りで指定（複数回指定可） |
| `--runs <N>` | `3` | 1 問題あたりの計測試行回数（1 以上の整数） |
| `--build-only` | `false` | Docker イメージのビルドのみ実行し、ベンチマークは実行しない |
| `--skip-build` | `false` | Docker ビルドをスキップし、既存イメージ（`ts-cp-bench-<env-id>`）を使用する |
| `--cooldown-ms <ms>` | `0` | 試行・問題・環境間の待機時間（ミリ秒）。ノート PC での熱ダレ対策に有効（例: `1000`） |
| `--strict-compare` | `false` | 出力比較時に行末空白・末尾改行の正規化を無効化し、完全一致で判定する |
| `--platform <platform>` | 未指定 | `docker build` / `docker run` に渡すプラットフォーム（例: `linux/amd64`, `linux/arm64`） |
| `--no-cache` | `false` | `docker build --no-cache` を付与し、`.cache/inputs/` の入力キャッシュも再生成する |
| `--compile-timeout-ms <ms>` | `120000` | コンパイルフェーズのタイムアウト（ミリ秒、1000 以上の整数） |
| `--hard-timeout-ms <ms>` | `30000` | 実行フェーズで TLE プロセスを強制終了するまでの Hard Timeout（ミリ秒、`Math.max(hardTimeoutMs, time_limit_ms)` が有効値） |
| `-h`, `--help` | - | ヘルプを表示して終了 |

### `scripts/report.ts` の使い方

```bash
bun run report <path/to/raw.json>
```

指定した `raw.json` と同じディレクトリに `report.md` を出力し、標準出力にも Overall Summary を表示します。`report.md` には Overall Summary に加え、実問題サブセット（Heavy / Real Problems Summary）、WJ・TLE 別のランキング表（Compile / Execution Time Ranking）、および失敗原因サマリー（Failure Root-Cause Summary）が含まれます。

### `scripts/gen-expected.ts` による `expected.txt` 生成

`meta.toml` と `generate.ts` だけ配置されたスキャフォールド済み問題（`Main.ts` または `expected.txt` が未配置の間は `bench.ts` が `[skip]` としてスキップします）に `Main.ts` を配置したあと、`baseline-node22-tsc59` コンテナを使って `expected.txt` を一括生成できます。

```bash
# 指定した問題の expected.txt を生成
bun run gen-expected <problem-id>

# expected.txt が未生成の問題をまとめて生成
bun run gen-expected --all-missing
```

---

## 2. GitHub Actions での実行

本番相当の `ubuntu-24.04`（`x86_64`）環境で計測するには、[.github/workflows/benchmark.yml](../.github/workflows/benchmark.yml) を使用します。

1. GitHub リポジトリの **Actions** タブから **TypeScript CP Benchmark** を開きます。
2. **Run workflow** をクリックし、パラメータを入力します。
   - `envs`: 計測する環境 ID（カンマ区切り、空文字で全環境）
   - `problems`: 計測する問題 ID（カンマ区切り、空文字で全問題）
   - `runs`: 1 問題あたりの試行回数（デフォルト `"3"`）
   - `cooldown_ms`: クールダウン時間（ミリ秒、デフォルト `"0"`）
   - `hard_timeout_ms`: TLE プロセス強制終了までの Hard Timeout（ミリ秒、デフォルト `"30000"`）
   - `build_only`: `true` にするとビルド成否のみ確認
   - `no_cache`: `true` にすると Docker ビルドキャッシュを無効化して最新バージョンで再ビルド
3. CPU 競合による計測ノイズを防ぐため、ジョブ内では全計測が**直列**に実行されます（ジョブタイムアウト `timeout-minutes: 240`）。
4. 完了後、ワークフローの Summary に `report.md` が表示され、Artifact（`benchmark-results-<run_number>`）として `raw.json` と `report.md` が保存されます。

---

## 3. 新しいベンチマーク問題を追加する

> [!TIP]
> AI エージェントに作業を依頼する場合は、Agent Skill [`add-benchmark-case`](../.agents/skills/add-benchmark-case/SKILL.md) を利用できます。

手動で追加する場合は、`benchmarks/<problem-id>/` ディレクトリを作成し、以下のファイルを配置します。

1. **`meta.toml`**:
   ```toml
   id = "my-problem"
   title = "問題のタイトル"
   time_limit_ms = 2000
   memory_limit_mb = 1024
   input_mode = "generator" # "generator" | "static"
   generator_cmd = "bun run generate.ts" # generator の場合
   # input_file = "input.txt"            # static の場合（省略時 "input.txt"）
   # expected_file = "expected.txt"      # 省略時 "expected.txt"
   ```
2. **`Main.ts`**: [SPEC.md](../SPEC.md) §2 の標準入出力規約（`readFileSync("/dev/stdin", "utf8")` + `console.log()`）に従った解答コードを作成します。
3. **`generate.ts`**（`input_mode = "generator"` の場合）: 固定シードの疑似乱数を使い、標準出力へ決定的に入力を書き出すスクリプトを作成します（または `static` モードで `input.txt` を配置します）。
4. **`expected.txt`**: `generate.ts` の出力を `Main.ts`（および可能なら別実装のオラクル）に流して期待出力を生成・検証します。`bun run gen-expected <problem-id>`（または `--all-missing`）を使えば、`baseline-node22-tsc59` コンテナ内でコンパイル・実行して `expected.txt` を自動生成できます。
5. **動作確認**:
   ```bash
   bun run bench --env baseline-node22-tsc59,baseline-bun12-tsc59 --problem my-problem --runs 2
   ```
   両ベースラインで `AC` になることを確認します。

---

## 4. 新しい実行環境を追加する

> [!TIP]
> AI エージェントに作業を依頼する場合は、Agent Skill [`add-benchmark-env`](../.agents/skills/add-benchmark-env/SKILL.md) を利用できます。

手動で追加する場合は、`environments/<env-id>/` ディレクトリを作成します。共通の [docker/Dockerfile](../docker/Dockerfile) を編集する必要はありません。

1. **`env.toml`**:
   ```toml
   id = "my-env"
   name = "My Runtime (v1.0)"
   category = "alternative" # baseline | compiler-upgrade | direct | aot | alternative
   source_file = "Main.ts"  # 省略時 "Main.ts"

   compile_cmd = "tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --noEmitOnError"
   run_cmd = "my-runtime Main.js" # {memory:b}, {memory:kb}, {memory:mb} が利用可能

   [compile_env]
   NO_COLOR = "1"

   [run_env]
   NO_COLOR = "1"
   ```
   直接実行系でコンパイルが不要な場合は `compile_cmd = ""` とします。
2. **`install.sh`**: `ubuntu:24.04` 上で root としてビルド時に 1 回実行されます。
   - `uname -m` で `x86_64` / `aarch64` を判別し、マルチアーキテクチャに対応させてください。
   - `node_modules`・`package.json`・`tsconfig.json` などジャッジ実行時に `/judge` に必要なファイルは `/opt/judge-base/` に配置します。
   - 可能な環境では AtCoder 2025/10 採用ライブラリ 6 種と `@ayaexptech/arcane` を導入します（ランタイム制約で導入できない場合は除外し、[ライブラリのドキュメント](libraries.md) に理由を追記します）。
3. **`profile.sh`**（任意）: `PATH` や `NODE_PATH` 等を設定する場合に作成します。
4. **検証とドキュメント反映**:
   ```bash
   bash -n environments/my-env/install.sh
   bun run bench --env my-env --build-only
   bun run bench --env baseline-node22-tsc59,my-env --runs 2
   ```
   問題がなければ [docs/environments.md](environments.md) と [docs/libraries.md](libraries.md) を更新します。
