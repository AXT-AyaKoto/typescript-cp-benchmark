# AXT-AyaKoto/typescript-cp-benchmark

競プロジャッジにふさわしいTypeScript実行環境を決めよう、というベンチマークです。

> [!NOTE]
> このリポジトリは、AIによって作られたVibe-Codingプロジェクトです。  
> テストの仕組みなどはすべてAIによって作られたものであることに留意してください。

---

<!-- ここからはAIが自由に書いて良い -->

将来の AtCoder 言語アップデート提案に向けて、現行の TypeScript 実行環境（`tsc 5.9.2` + `Node.js 22.19.0` / `Bun 1.2.21`）と新規提案候補（コンパイラ刷新・直接実行・AOT ネイティブコンパイラ・独自ランタイムなど全 20 環境）を、同一の Docker コンテナ条件で比較計測するためのベンチマーク基盤です。

## 特長

- **AtCoder 準拠の統一条件**: `ubuntu:24.04` ベース、1 CPU（`--cpus=1`）、メモリ 1024 MiB（`--memory=1024m --memory-swap=1024m`）、ネットワーク遮断（`--network=none`）、実時間（Wall time）による TLE 判定。
- **互換性スコアの可視化**: 実行速度だけでなく、`Main.ts`（`readFileSync("/dev/stdin", "utf8")` + `console.log()`）や AtCoder 2025/10 採用ライブラリ・`@ayaexptech/arcane` がそのままコンパイル・実行・AC できるかを `N/M` 形式で記録します。
- **ローカルと CI の共通化**: macOS（Apple Silicon + OrbStack）での手元計測と、GitHub Actions（`ubuntu-24.04` / `x86_64`）での本番相当計測を、同じ `docker/Dockerfile` と `scripts/bench.ts` で実行できます。

## クイックスタート

### ローカル実行（macOS + OrbStack）

Docker 互換 CLI（OrbStack / Docker Desktop）と Bun（または Node.js）を用意して実行します。

```bash
# 全環境・全ベンチマークを実行
bun run bench

# 特定の環境・問題だけ絞って試す
bun run bench --env baseline-node22-tsc59,node-latest-tsgo --problem sample-io-heavy --runs 3

# ビルドのみ確認する
bun run bench --build-only

# 生成された raw.json からレポートのみ再生成する
bun run report results/<timestamp>/raw.json
```

> [!TIP]
> 環境によって `bun run` が使えない場合は、`node scripts/bench.ts ...` / `node scripts/report.ts ...` でも同様に実行できます（`scripts/bench.ts` は `Bun` 非存在時の TOML フォールバックパーサを備えています）。

### GitHub Actions での実行

1. リポジトリの **Actions** タブから **TypeScript CP Benchmark**（[benchmark.yml](.github/workflows/benchmark.yml)）を選択します。
2. **Run workflow** を押し、必要に応じて `envs`（カンマ区切り）・`problems`・`runs`・`cooldown_ms`・`build_only`・`no_cache` を指定して実行します。
3. 完了後、**Job Summary** に `report.md` が表示され、Artifact として `raw.json` と `report.md` をダウンロードできます。

## リポジトリ構成

```text
.
├── .github/workflows/benchmark.yml  # GitHub Actions 計測ワークフロー
├── .agents/skills/                  # Agent Skills（環境追加・問題追加ガイド）
├── benchmarks/                      # 1 ディレクトリ = 1 ベンチマーク問題
├── docker/Dockerfile                # 全環境共通のベース Dockerfile (ubuntu:24.04)
├── docs/                            # 詳細ドキュメント
├── environments/                    # 1 ディレクトリ = 1 実行環境（計 20 環境）
├── results/                         # 計測結果出力先（.gitignore 対象）
├── scripts/
│   ├── bench.ts                     # ビルド・実行・計測・集計 CLI
│   ├── container-runner.sh          # コンテナ内計測ラッパー
│   └── report.ts                    # raw.json -> report.md 生成
├── SPEC.md                          # 設計仕様書
└── package.json
```

## ドキュメント

- [アーキテクチャと計測仕様](docs/architecture.md) — 共通 Dockerfile、`/opt/judge-base` の仕組み、計測・判定ロジック
- [ベンチマーク対象環境一覧](docs/environments.md) — 全 18 環境（カテゴリ A〜E）のコマンドと注意点
- [利用可能ライブラリ一覧](docs/libraries.md) — AtCoder 2025/10 採用ライブラリ + `@ayaexptech/arcane` の環境別対応表
- [使い方・拡張ガイド](docs/usage.md) — CLI 全オプション、ローカル / CI 実行手順、環境・問題の追加方法

## Agent Skills

このリポジトリでは、ベンチマーク問題や実行環境の追加手順を Agent Skill として同梱しています。

- [`add-benchmark-case`](.agents/skills/add-benchmark-case/SKILL.md) — 新しいベンチマーク問題（`Main.ts`・`generate.ts`・`expected.txt`・`meta.toml`）の追加
- [`add-benchmark-env`](.agents/skills/add-benchmark-env/SKILL.md) — 新しい TypeScript 実行環境（`env.toml`・`install.sh`・ドキュメント更新）の追加
