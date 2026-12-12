# アーキテクチャと計測仕様

このドキュメントでは、`typescript-cp-benchmark` のリポジトリ構造、共通コンテナ設計、計測・ジャッジ判定の仕組みを説明します。全体の設計方針は [SPEC.md](../SPEC.md) もあわせて参照してください。

## リポジトリ構成の役割

| パス | 役割 |
| :--- | :--- |
| [docker/Dockerfile](../docker/Dockerfile) | 全環境で共通利用する `ubuntu:24.04` ベースの単一 Dockerfile |
| [scripts/bench.ts](../scripts/bench.ts) | 環境・問題の発見、入力生成、Docker ビルド・実行、集計、`raw.json` / `report.md` 出力を担うメイン CLI |
| [scripts/container-runner.sh](../scripts/container-runner.sh) | コンテナ内で実行され、`compile` / `run` のタイムアウト制御・実時間計測・Peak RSS 取得を行うスクリプト |
| [scripts/report.ts](../scripts/report.ts) | `raw.json` から Markdown 比較表（`report.md`）を生成するフォーマッタ |
| `environments/<env-id>/` | 実行環境ごとの定義（`env.toml`、`install.sh`、任意で `profile.sh` や補助ラッパー） |
| `benchmarks/<problem-id>/` | 問題ごとの定義（`meta.toml`、`Main.ts`、`expected.txt`、および `generator` モード時の `generate.ts`） |
| `results/<timestamp>/` | 計測結果（`raw.json`・`report.md`）の出力先（`.gitignore` 対象） |

## 共通 `docker/Dockerfile` の構造

[docker/Dockerfile](../docker/Dockerfile) はビルド引数 `ENV_DIR`（例: `environments/baseline-node22-tsc59`）を受け取り、どの環境も同じ手順でイメージ化します。

1. ベースイメージ `ubuntu:24.04` 上に最小限の共通ツール（`bash`, `build-essential`, `ca-certificates`, `coreutils`, `curl`, `git`, `gnupg`, `jq`, `pkg-config`, `python3`, `time`, `unzip`, `wget`, `xz-utils`）をインストールします。
2. 実行ユーザー `runner` と作業ディレクトリ `/judge`、環境配置先 `/env`、共通アセット置き場 `/opt/judge-base` を作成します。
3. [scripts/container-runner.sh](../scripts/container-runner.sh) を `/usr/local/bin/container-runner.sh` に配置します。
4. `${ENV_DIR}/` の中身を `/env/` にコピーし、ビルド時に `/env/install.sh` を 1 回だけ実行します。
5. 最終的に `USER runner` / `WORKDIR /judge` で待機状態になります。

## `/opt/judge-base` と `/env/profile.sh` の契約

`scripts/bench.ts` はコンパイル時・実行時にホスト側の一時ディレクトリを `/judge` へバインドマウントします。そのため、Docker ビルド時に `/judge` へ直接ファイルを置くとマウントで隠れてしまいます。

この問題を避けるため、[scripts/container-runner.sh](../scripts/container-runner.sh) は以下の契約でコンテナ内環境を復元します。

1. **プロファイル読み込み**: `/env/profile.sh` が存在する場合、`compile` / `run` の両方を実行する前に `. /env/profile.sh` で読み込みます（`PATH`、`NODE_PATH`、`LIBRARY_PATH` などの設定に使用）。
2. **`/opt/judge-base` の展開**: `/opt/judge-base/*`（隠しファイル含む）を `/judge` へ展開します。
   - `/opt/judge-base/node_modules`（ディレクトリ）は `/judge/node_modules` へ**シンボリックリンク**を作成します（高速化・容量節約）。
   - それ以外のファイル（`package.json`、`tsconfig.json` 等）は `/judge/` へ**コピー**します（既に同名ファイルがマウントされている場合は上書きしません）。
3. **コンパイル成果物の引き継ぎ**: `compile` フェーズで `/judge` に生成された成果物（`Main.js` やバイナリ等）は、ホスト側の一時ディレクトリ経由で各 `run` 試行の一時ディレクトリへコピーされ、試行ごとにフレッシュな `docker run --rm` コンテナで実行されます。

## コンテナ分離と計測方法

### 実行リソース制限

`scripts/bench.ts` は各実行試行ごとに以下のオプションで `docker run --rm` を起動します。

- `--cpus=1`: CPU コア数を 1 に制限
- `--memory=<memory_limit_mb>m --memory-swap=<memory_limit_mb>m`: スワップ込みでメモリ上限を厳格に制限（デフォルト `1024m`）
- `--ulimit stack=<memory_bytes>:<memory_bytes>`: AtCoder ジャッジに合わせてスタックサイズ上限をメモリ上限と同一バイト数（例: `1024 MiB` = `1073741824`）に設定し、[scripts/container-runner.sh](../scripts/container-runner.sh) 内の `run` モードで `ulimit -s "$(ulimit -Hs)"` によりソフト上限も引き上げ
- `--network=none`: コンパイル・実行ともに外部ネットワークを遮断
- `--platform <platform>`: `--platform` 指定時（例: `linux/amd64`）のみ付与

### 時間とメモリの計測

[scripts/container-runner.sh](../scripts/container-runner.sh) 内で以下を計測します。

- **実時間（Wall time, ms）**: コマンド開始直前と終了直後の `date +%s%3N` の差分で算出します。
- **Peak RSS（KiB）**: `/usr/bin/time -v` の `Maximum resident set size` から抽出します。
- **タイムアウト制御（Soft TL と Hard Timeout の分離）**: `timeout -k 2s <HARD_TIMEOUT_SEC>s bash -c "$CMD"` を使用し、ジャッジの Soft TL（`meta.toml` の `time_limit_ms`）とプロセス強制終了の Hard Timeout（`--hard-timeout-ms`、デフォルト `30000 ms`、`Math.max(hardTimeoutMs, time_limit_ms)`）を分離しています。
  - `time_limit_ms` を超過しても `effectiveHardTimeoutMs` 以内に完了した場合は強制終了せず、実測の `wall_ms` と `peak_rss_kb` を記録したうえで期待出力との一致判定（`output_matched`）も行います。
  - `effectiveHardTimeoutMs` を超過して強制終了された場合は `killed = true`（`output_matched = null`）として記録します。
  - `compile` モードのデフォルトタイムアウトは `120000 ms`（`--compile-timeout-ms` で変更可能）です。

### 入力キャッシュと出力比較

- **入力準備**: `input_mode = "generator"` の場合、計測開始前にホスト側で一度だけ `generator_cmd` を実行し、`.cache/inputs/<problem-id>.txt` にキャッシュします（`--no-cache` で再生成）。全環境に**完全に同一の入力ファイル**を `/io/input.txt:ro` として渡します。
- **出力比較**: デフォルトでは各行末の空白（`[ \t\r]+`）および末尾の空行を取り除いて比較します（`--strict-compare` 指定時は完全一致で比較）。

## ジャッジステータス判定順序

1. **`BUILD_ERR`**: Docker イメージのビルドに失敗した場合。他の環境の計測は止めずに続行し、該当環境の全問題が `BUILD_ERR` として記録されます。
2. **`CE`**: `compile_cmd` が非ゼロ終了コードまたはタイムアウトした場合、あるいは `Main.ts` が見つからない場合。
3. **`MLE`**: コンテナが OOM Kill（exit code `137` かつタイムアウトでない）された場合、または `peak_rss_kb > memory_limit_mb * 1024` の場合。
4. **`TLE`**: `killed = true`（Hard Timeout 超過による強制終了）、または `wall_ms > time_limit_ms` の場合。Hard Timeout 内で完走した TLE は `TLE (✓)`（出力一致）または `TLE (WA)`（出力不一致）として実測 Wall time / Peak RSS とともに表示され、強制終了された場合は `>30000 (killed)` 等として表示されます。
5. **`RE`**: runner メタデータ欠損、または `exit_code !== 0` の場合。
6. **`WA`**: 正常終了（exit code `0`）したが期待出力と一致しない場合。
7. **`AC`**: 上記すべてを通過し、出力が期待値と一致した場合。

複数回（`--runs`）実行した場合、1 回でも `AC` 以外の試行があれば最初の失敗ステータスを問題全体のステータスとし、全試行 `AC` の場合のみ `AC` となります。集計表では実行時間の中央値（`median_ms`）・最小値・最大値、および最大 Peak RSS を報告します。

なお、`benchmarks/<problem-id>/` に `meta.toml` だけ存在し `Main.ts` または `expected.txt` が未配置のディレクトリ（スキャフォールド済み問題）は、`scripts/bench.ts` が `[skip]` 警告を出して安全にスキップします。

## レポート集計仕様（`scripts/report.ts`）

生成される `report.md` には以下のセクションが含まれます。

- **Overall Summary**: 全環境・全問題の互換性（`AC/N`）、平均コンパイル時間、総実行時間（中央値合計）、最大 Peak RSS、`baseline-node22-tsc59` との速度比。
- **Heavy / Real Problems Summary**: `sample-` 以外の実問題（`practice2-f`、`practice2-k`、`practice2-k-fast`（`ModOpsFast` / `number` + 埋め込み Wasm 版）、`yosupo-dynamic-seq-affine`、`abc*` 等）に絞った互換性・合計時間・ベースライン比。
- **Heavy / Real Problems Speedup Comparison (incl. completed TLE runs)**: `AC` に加えて Hard Timeout 内で完走・出力一致した `TLE (✓)` も比較対象に含め、`baseline-node22-tsc59` に対する高速化倍率を算出する比較表。
- **Speed Rankings**:
  - `Compile Time Ranking (WJ Reduction)`（コンパイル時間ランキング）
  - `Execution Time Ranking (TLE Avoidance)`（全体および実問題の実行時間ランキング）
- **Per-Problem Details**: 問題別の各環境ステータス・実行時間（中央値 / 最小 / 最大）・Peak RSS・コンパイル時間。
- **Failures & Notes（Failure Root-Cause Summary）**: `TSxxxx`、`SCxxxx`、`ERR_MODULE_NOT_FOUND`、`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`、`Maximum call stack`、`TLE`、`MLE`、`BUILD_ERR` などのエラーシグネチャを集約した原因サマリー。
