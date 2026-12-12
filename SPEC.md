# AtCoder TypeScript 実行環境ベンチマーク基盤 設計仕様書

## 1. プロジェクト概要・目的

将来の AtCoder 言語アップデート提案に向けて、現行の TypeScript 実行環境と新規提案候補（ランタイム・コンパイラ・AOT 処理系）を同一条件で比較計測できるベンチマーク基盤を構築する。

### 設計ゴール

- **AtCoder ジャッジ環境への高い再現性**: OS・インストール手順・コンパイル／実行コマンド・リソース制限を AtCoder の公開仕様に揃える。
- **環境の追加しやすさ**: 共通の `Dockerfile` を 1 つだけ用意し、新しい候補は `environments/<env-id>/` に定義ファイルとインストールスクリプトを追加するだけで計測対象に組み込める構造にする。
- **ローカルと CI の完全共通化**: ローカル（macOS Apple Silicon + OrbStack）での動作確認・相対計測と、GitHub Actions（`ubuntu-24.04` / `x86_64`）での本番相当計測を、同じコンテナ構成・同じスクリプトで実行する。
- **リポジトリ完結**: テストケースは自作ジェネレータ（シード固定）または固定テキスト入力で管理し、AtCoder 公式テストケースの無断再配布を行わない。

---

## 2. 動作環境・前提条件

| 項目 | 仕様 |
| :--- | :--- |
| ベース OS | `ubuntu:24.04`（AtCoder 2025/10 言語アップデート準拠） |
| ローカル実行環境 | macOS（Apple Silicon）+ OrbStack（Docker 互換 CLI） |
| 本番計測環境 | GitHub Actions `ubuntu-24.04`（`x86_64`） |
| デフォルト制限 | CPU 1 コア（`--cpus=1`）、メモリ 1024 MiB（`--memory=1024m --memory-swap=1024m`）、ネットワーク遮断（`--network=none`） |
| 時間計測方式 | **実時間（Wall time）**（AtCoder の TLE 判定基準に合わせる） |
| 参照仕様 | [AtCoder で使用出来る言語とライブラリの一覧 (2025/10)](https://img.atcoder.jp/file/language-update/2025-10/language-list.html) |

### 解答コードの標準入出力規約

すべてのベンチマーク問題および評価対象環境において、解答コード（`Main.ts`）は以下の標準入出力形式を前提とする。

```ts
import { readFileSync } from "node:fs";

function Main(inputText: string): void {
  // 出力は console.log() を使用
}

Main(readFileSync("/dev/stdin", "utf8"));
```

この形式のコードがそのままコンパイル・実行・AC できるかどうかも、AtCoder 採用可否の重要な評価軸（互換性スコア）として扱う。

---

## 3. ベンチマーク対象環境一覧

現行の AtCoder 環境（`node:fs` 前提に伴い現行 Deno は除外）をベースラインとし、コンパイラ更新・ランタイム更新・直接実行・AOT ネイティブ化・独自エンジンを幅広く比較する。

### A. ベースライン（現行 AtCoder 2025/10 環境）

| 環境 ID | 構成 | 備考 |
| :--- | :--- | :--- |
| `baseline-node22-tsc59` | `tsc 5.9.2` + `Node.js 22.19.0` | 公式のコンパイルオプション・`node.sh`（`{memory:kb}` 渡し）を再現 |
| `baseline-bun12-tsc59` | `tsc 5.9.2` + `Bun 1.2.21` | 公式のコンパイル／実行コマンドを再現 |

### B. コンパイラ・ランタイム更新枠（実用本命）

| 環境 ID | 構成 | 備考 |
| :--- | :--- | :--- |
| `node-latest-tsc` | 最新 `tsc` + 最新 `Node.js` | 現行構成の単純バージョンアップ |
| `bun-latest-tsc` | 最新 `tsc` + 最新 `Bun` | 現行構成の単純バージョンアップ |
| `node-latest-tsgo` | `tsgo`（TypeScript 7 Go 製コンパイラ）+ 最新 `Node.js` | WJ（コンパイル時間）短縮の検証 |
| `bun-latest-tsgo` | `tsgo` + 最新 `Bun` | 同上 |
| `node-latest-tsrs` | `tsrs`（[oxc-project/tsrs](https://github.com/oxc-project/tsrs)）+ 最新 `Node.js` | Rust 製 TS7 コンパイラの速度・メモリ検証 |
| `bun-latest-tsrs` | `tsrs` + 最新 `Bun` | 同上 |

### C. ランタイム直接実行・バンドル枠

| 環境 ID | 構成 | 備考 |
| :--- | :--- | :--- |
| `bun-latest-direct` | 最新 `Bun`（TypeScript 直接実行） | コンパイルステップ省略時の比較 |
| `bun-latest-aot` | 最新 `Bun`（`bun build --compile`） | 単一バイナリ化（JSC 内蔵）の起動・実行比較 |
| `node-latest-strip` | 最新 `Node.js`（ネイティブ Type Stripping） | Bun 直接実行との比較用対照群 |

### D. AOT ネイティブコンパイラ枠

| 環境 ID | 構成 | 備考 |
| :--- | :--- | :--- |
| `perry` | [Perry](https://www.google.com/search?q=https%3A%2F%2Fwww.perryts.com%2Fja%2F)（`PerryTS/perry`） | SWC + LLVM によるネイティブ機械語化 |
| `scriptc` | [scriptc](https://www.google.com/search?q=https%3A%2F%2Fscriptc.dev%2F)（`vercel-labs/scriptc`） | TS 型情報を活用したネイティブ化 |
| `porffor` | Porffor | JS/TS の AOT コンパイラ（Wasm / ネイティブ） |
| `static-hermes` | Static Hermes | Meta Hermes の静的型 AOT コンパイル版 |

### E. 独自・軽量・別系統ランタイム枠

| 環境 ID | 構成 | 備考 |
| :--- | :--- | :--- |
| `antjs` | [Ant.js](https://www.google.com/search?q=https%3A%2F%2Fantjs.org%2F) | 独自最適化 JIT エンジン（Ant Silver）搭載の軽量ランタイム |
| `quickjs-ng` | QuickJS-NG（+ `tsc` または `tsgo`） | 非 JIT 軽量インタプリタの対照ベースライン |
| `graaljs` | GraalJS / GraalVM（+ `tsc` または `tsgo`） | JVM 系 JIT エンジンの比較参考枠 |

---

## 4. リポジトリ構成

```text
.
├── docker/
│   └── Dockerfile              # 全環境で共通のベース Dockerfile（Ubuntu 24.04）
├── environments/               # 1 ディレクトリ = 1 ベンチマーク対象環境
│   ├── baseline-node22-tsc59/
│   │   ├── env.toml            # コンパイル／実行コマンド・環境変数・メタデータ
│   │   ├── install.sh          # AtCoder 公式のインストールスクリプト相当
│   │   └── node.sh             # （必要時のみ）実行ラッパー等の補助ファイル
│   └── ...
├── benchmarks/                 # 1 ディレクトリ = 1 問題
│   ├── sample-io-heavy/
│   │   ├── meta.toml           # 時間制限・メモリ制限・入力方式
│   │   ├── Main.ts             # 解答コード
│   │   ├── generate.ts         # 決定的な入力ジェネレータ（シード固定）
│   │   └── expected.txt        # 期待出力（または自動生成スクリプト）
│   └── ...
├── scripts/
│   ├── bench.ts                # ビルド・実行・計測・集計のメイン CLI
│   ├── container-runner.sh     # コンテナ内でコンパイル／実行／計測を行うスクリプト
│   └── report.ts               # JSON 生データから Markdown 比較表を生成
├── results/                    # 出力先（.gitignore 対象）
├── .github/
│   └── workflows/
│       └── benchmark.yml       # GitHub Actions 計測ワークフロー
├── package.json
└── README.md
```

---

## 5. 各ファイルの詳細仕様

### 5.1 共通 `docker/Dockerfile`

- ビルド引数 `ARG ENV_DIR` を受け取り、どの環境も同じ手順でイメージ化できるようにする。
- 共通レイヤーで `ubuntu:24.04` に基本ツール（`curl`, `wget`, `ca-certificates`, `git`, `unzip`, `time`, `build-essential` 等の必要最小限）を導入し、AtCoder 相当の実行ユーザー（例: `runner`、作業ディレクトリ `/judge`）を作成する。
- `${ENV_DIR}/` 配下の `install.sh` および補助ファイルをコピーし、`install.sh` をビルド時に 1 回だけ実行する（Docker レイヤーキャッシュにより、計測のたびに再インストールしない）。
- `scripts/container-runner.sh` をイメージ内に配置する。

### 5.2 環境定義ファイル `environments/<env-id>/env.toml`

AtCoder の言語一覧と同じ情報モデル・プレースホルダ（`{memory:b}`, `{memory:kb}`, `{memory:mb}`）を採用する。

```toml
id = "baseline-node22-tsc59"
name = "TypeScript 5.9 (tsc 5.9.2 + Node.js 22.19.0)"
category = "baseline" # baseline | compiler-upgrade | direct | aot | alternative
source_file = "Main.ts"

# コンパイル不要な環境（直接実行系）は空文字または省略可
compile_cmd = "tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --noEmitOnError"
run_cmd = "sh /env/node.sh {memory:kb} Main.js ONLINE_JUDGE ATCODER"

[compile_env]
NO_COLOR = "1"

[run_env]
NO_COLOR = "1"
```

### 5.3 問題定義ファイル `benchmarks/<problem-id>/meta.toml`

```toml
id = "sample-io-heavy"
title = "大量入出力 + 集計"
time_limit_ms = 2000
memory_limit_mb = 1024
input_mode = "generator" # "generator" | "static"
generator_cmd = "bun run generate.ts" # input_mode = "generator" の場合
```

- 入力ファイルは計測開始前にホスト側で一度だけ生成・キャッシュし、全環境へ**完全に同一の入力ファイル**をマウントして渡す。
- 出力検証は各行末の空白および末尾改行の差異を吸収する標準的なテキスト比較（厳密比較オプションも切替可能）を行う。

---

## 6. 計測・判定・エラーハンドリング仕様

### 計測項目

1. **ビルド成否**: Docker イメージのビルド成功／失敗（失敗時は `BUILD_ERR` として記録し、**他の環境の計測を止めずに続行**する）。
2. **コンパイル時間（ms）** および **コンパイル時 Peak RSS（KiB）**: 提出ごとに 1 回計測。
3. **実行時間（実時間 / Wall time, ms）**: 各問題につき複数回（デフォルト 3〜5 回、CLI オプションで変更可能）実行し、**中央値（median）・最小値・最大値**を記録する。
4. **実行時 Peak RSS（KiB）**: コンテナ内の `/usr/bin/time -v`（Maximum resident set size）等で取得。
5. **ジャッジステータス**:
   - `AC`: 制限時間・メモリ内で正常終了し、出力が期待値と一致
   - `WA`: 正常終了だが出力が不一致
   - `TLE`: `time_limit_ms` を超過して強制終了（例: `timeout` コマンドで制御）
   - `MLE`: メモリ制限超過（OOM Kill / exit code 137 等）
   - `RE`: ゼロ以外の終了コード
   - `CE`: コンパイルコマンドが非ゼロで終了
   - `BUILD_ERR`: コンテナビルド失敗

### 計測の公正性・安定化

- **熱ダレ対策（ローカル向け）**: オプションで問題・環境間のクールダウン（例: `--cooldown-ms 1000`）を入れられるようにする。
- **環境ごとの分離**: 1 計測ごとにフレッシュな `docker run --rm` を起動し、前の実行のキャッシュや一時ファイルが残らないようにする。
- **互換性スコア**: レポートに「全 N 問中 AC した数（例: `5/5`）」を必ず併記し、速くても動かない処理系が一目で分かるようにする。

### 出力フォーマット

- `results/<timestamp>/raw.json`: 実行環境情報（ホスト OS・CPU・アーキテクチャ・日時）と全試行の生計測データ。
- `results/<timestamp>/report.md`: 以下の表を含む比較レポート。
  - 総合サマリー表（環境名・互換性スコア・平均コンパイル時間・総実行時間・最大 Peak RSS・ベースライン比）
  - 問題別の詳細表（各問題のステータス・実行時間中央値・Peak RSS）

---

## 7. CLI・GitHub Actions 仕様

### ローカル CLI（`scripts/bench.ts`）

手元のランタイム（Bun 推奨、Node でも可）から以下のように簡単に叩けるようにする。

```bash
# 全環境・全問題を計測
bun run bench

# 特定の環境・問題だけ指定して高速に試す
bun run bench --env baseline-node22-tsc59,node-latest-tsgo --problem sample-io-heavy --runs 3

# ビルドのみ確認
bun run bench --build-only

# 既存の raw.json からレポートのみ再生成
bun run report results/<timestamp>/raw.json
```

### GitHub Actions（`.github/workflows/benchmark.yml`）

- トリガー: `workflow_dispatch`（入力パラメータ: 対象環境フィルタ `envs`、試行回数 `runs`）。
- ランナー: `ubuntu-24.04`（`x86_64`）。
- **直列実行**: CPU 競合による計測ノイズを避けるため、ベンチマーク実行自体は 1 ジョブ内で直列に回す（Docker Buildx の GHA キャッシュを活用してビルド時間は短縮）。
- 結果出力: 生成した `report.md` を `$GITHUB_STEP_SUMMARY` に出力し、`raw.json` と `report.md` を Workflow Artifact としてアップロードする。

---

## 8. 初期サンプルベンチマーク問題

基盤の動作確認およびユーザー自身の AtCoder AC コードを追加する前のテスト用として、傾向の異なる 3〜4 問の軽量ベンチマークを最初に同梱する。

1. `sample-io-heavy`: 大量整数（例: $N = 5 \times 10^5$）の読み込み・集計・大量出力（`readFileSync` / 文字列パース / `console.log` の性能差を見る）
2. `sample-cpu-loop`: 密な数値計算・配列操作・ソート（JIT 最適化・AOT 機械語化の差を見る）
3. `sample-bigint`: `BigInt` 演算・剰余計算（`BigInt` 実装の速さと互換性を見る）
4. `sample-graph-bfs`: グラフ構築＋ BFS/DFS（オブジェクト／TypedArray のメモリ確保と GC 負荷を見る）

---

## 9. 実装フェーズ（推奨作業手順）

新興ツールや AOT コンパイラは Linux 環境でのビルド手順が変わりやすいため、以下の順序で段階的に実装・検証する。

1. **Phase 1（基盤＋ベースライン）**:
   - リポジトリ構造、共通 `docker/Dockerfile`、`scripts/container-runner.sh`、`scripts/bench.ts`、`scripts/report.ts` を実装。
   - 初期サンプル問題（3〜4 問）を作成。
   - `baseline-node22-tsc59` と `baseline-bun12-tsc59` を実装し、ローカル（OrbStack）でビルド→計測→Markdown レポート出力まで一気通貫で動作確認する。
2. **Phase 2（Node / Bun 系アップデート・コンパイラ刷新枠）**:
   - `node-latest-tsc`, `bun-latest-tsc`, `node-latest-tsgo`, `bun-latest-tsgo`, `node-latest-tsrs`, `bun-latest-tsrs`, `bun-latest-direct`, `bun-latest-aot`, `node-latest-strip` を追加し動作確認。
3. **Phase 3（AOT ネイティブ・独自・別系統エンジン枠）**:
   - `perry`, `scriptc`, `porffor`, `static-hermes`, `antjs`, `quickjs-ng`, `graaljs` を順次追加。
   - インストールやコンパイルに制約がある環境も、`BUILD_ERR` / `CE` として正常にレポート集計されることを確認する。
4. **Phase 4（CI 整備・ドキュメント）**:
   - `.github/workflows/benchmark.yml` を実装。
   - `README.md` にローカル実行手順（OrbStack）、GitHub Actions 実行手順、新しい環境・問題の追加方法をまとめる。
