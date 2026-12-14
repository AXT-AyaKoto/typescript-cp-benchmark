# 利用可能ライブラリ一覧

このベンチマークでは、[AtCoder で使用出来る言語とライブラリの一覧 (2025/10)](https://img.atcoder.jp/file/language-update/2025-10/language-list.html) で提供されている JavaScript/TypeScript 向けライブラリ群に加えて、競プロ向け TypeScript ライブラリ [`@ayaexptech/arcane`](https://jsr.io/@ayaexptech/arcane)（[GitHub: AXT-Studio/Arcane](https://github.com/AXT-Studio/Arcane)）を対象としています。

## 対象ライブラリ一覧

### AtCoder 2025/10 採用ライブラリ（npm）

| パッケージ名 | ベースライン固定バージョン | 主な用途・収録データ構造 |
| :--- | :--- | :--- |
| `ac-library-js` | `0.1.1` | AtCoder Library (ACL) の JS/TS 移植（`FenwickTree`, `Segtree`, `DSU` 等） |
| `data-structure-typed` | `2.0.4` | `Heap`, `RedBlackTree`, `Trie`, `Deque` 等の汎用データ構造 |
| `immutable` | `5.1.3` | 永続データ構造（`Map`, `List`, `Set` 等） |
| `lodash` (+ `@types/lodash`) | `4.17.21` (`@types/lodash@4.17.20`) | 配列・コレクション・ユーティリティ関数群 |
| `mathjs` | `14.7.0` | 数値計算・数論関数（`gcd`, `lcm`, 行列計算等） |
| `tstl` | `3.0.0` | C++ STL 風コンテナ（`TreeMap`, `TreeSet`, `PriorityQueue` 等） |

### 追加検証ライブラリ（JSR）

| パッケージ名 | ソース | 主な用途 |
| :--- | :--- | :--- |
| `@ayaexptech/arcane` | [jsr.io/@ayaexptech/arcane](https://jsr.io/@ayaexptech/arcane) | 競技プログラミング向け TypeScript アルゴリズム・データ構造ライブラリ（`DisjointSet`, `BinaryHeap` 等） |

> [!NOTE]
> `compiler-upgrade` / `direct` / `aot` 系の一部環境では最新バージョン（バージョン指定なし）を導入しているものがあります。正確な固定有無は各環境の `install.sh` を参照してください。

## インポート例

[benchmarks/sample-libs/Main.ts](../benchmarks/sample-libs/Main.ts) では以下のようにインポートしています。

```ts
import { readFileSync } from "node:fs";
import { BinaryHeap, DisjointSet } from "@ayaexptech/arcane";
import { FenwickTree } from "ac-library-js";
import { Heap } from "data-structure-typed";
import { Map as ImmutableMap } from "immutable";
import _ from "lodash";
import { gcd, lcm } from "mathjs";
import { TreeMap } from "tstl";
```

---

## 環境別ライブラリ対応・除外マトリクス

すべてのライブラリが全 20 環境で利用できるわけではありません。ランタイムやコンパイラの制約に応じて、ビルド時導入・除外が分かれます。

| 環境 ID | カテゴリ | AtCoder 6 ライブラリ | `@ayaexptech/arcane` | 導入方式・除外理由 / 注意点 |
| :--- | :--- | :---: | :---: | :--- |
| `baseline-node22-tsc59` | `baseline` | 導入済み（固定） | 導入済み | `npm install` + `npx --yes jsr add @ayaexptech/arcane`。`package.json` の `"type": "module"` を省略し、CJS 出力で `data-structure-typed@2.0.4`（ESM ビルドに拡張子なしディレクトリ import あり）を読み込みつつ Node 22 の `require(esm)` で `@ayaexptech/arcane` を利用 |
| `baseline-bun12-tsc59` | `baseline` | 導入済み（固定） | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane` |
| `node-latest-tsc` | `compiler-upgrade` | 導入済み | 導入済み | `npm install` + `npx --yes jsr add @ayaexptech/arcane` |
| `bun-latest-tsc` | `compiler-upgrade` | 導入済み | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane` |
| `node-latest-tsgo` | `compiler-upgrade` | 導入済み | 導入済み | `npm install` + `npx --yes jsr add @ayaexptech/arcane` |
| `bun-latest-tsgo` | `compiler-upgrade` | 導入済み | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane` |
| `node-latest-tsrs` | `compiler-upgrade` | 導入済み | 導入済み | `npm install` + `npx --yes jsr add @ayaexptech/arcane` |
| `bun-latest-tsrs` | `compiler-upgrade` | 導入済み | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane` |
| `bun-latest-direct` | `direct` | 導入済み | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane` |
| `bun-latest-aot` | `aot` | 導入済み | 導入済み | `bun add` + `bunx jsr add @ayaexptech/arcane`（全 `bun-latest-*` 環境で `BUN_JSC_maxPerThreadStackUsage=1073741824`（1 GiB）設定） |
| `node-latest-strip` | `direct` | 導入済み | 導入済み | `npm install` + `npx --yes jsr add @ayaexptech/arcane`。JSR npm 互換パッケージは事前トランスパイル済み `.js` を配布するため、`node_modules` 内 Type Stripping 制限に抵触せず `sample-libs` を含む `5/5 AC` を確認 |
| `graaljs` | `alternative` | 導入済み（固定） | 導入済み | `npm install`（`@types/node` は非固定）+ `--registry=https://npm.jsr.io @jsr/ayaexptech__arcane`（`@ayaexptech/arcane` へシンボリックリンク）。`--skipLibCheck` 指定により `sample-libs` を含む全 5 問がコンパイル成功（実行は `TLE`） |
| `antjs` | `alternative` | 導入済み（固定） | 導入済み（`.npmrc` 経由） | `/opt/judge-base/.npmrc` に `@jsr:registry=https://npm.jsr.io` を設定し `ant add` で導入（`sample-libs` はランタイム互換性により `RE`） |
| `scriptc` | `aot` | 導入済み（固定） | 導入済み | ビルド時バンドル用に `/opt/judge-base/` へ導入（部分対応。`sample-libs` は上流 AOT 制約 `SC1090` により `CE`） |
| `perry` | `aot` | 導入済み（ビルド時） | 導入済み（ビルド時） | `/opt/judge-base/node_modules` に導入済み（パッケージ未解決による `CE` を解消）。ただし実験的 AOT サブセットのため `sample-libs` は AOT 言語制約により `CE` |
| `porffor` | `aot` | 導入済み（ビルド時） | 導入済み（ビルド時） | `/opt/judge-base/node_modules` に導入済み。ただし実験的 AOT サブセットのため `sample-libs` は AOT 言語制約により `CE` |
| `static-hermes` | `aot` | 導入済み（`tsc` 用） | 導入済み（`tsc` 用） | `/opt/judge-base/node_modules` に導入し `tsc` 段階の型解決を通過させる構成。実行環境は Node.js ランタイム・`node_modules` 解決を持たないため実行不可 |
| `tsn-forge` | `aot` | 導入済み（固定） | 導入済み | ビルド時解決用に `/opt/judge-base/` へ導入（`sample-libs` は `data-structure-typed@2.0.4` の ESM ディレクトリ import により `TSN2099` で `CE`） |
| `tsn-gcc` | `aot` | 導入済み（固定） | 導入済み | ビルド時解決用に `/opt/judge-base/` へ導入（`sample-libs` は `data-structure-typed@2.0.4` の ESM ディレクトリ import により `TSN2099` で `CE`） |
| `quickjs-ng` | `alternative` | 導入済み（`tsc` 用） | 導入済み（`tsc` 用） | `/opt/judge-base/node_modules` に導入し `tsc` 段階の型解決を通過させる構成（`6/6` コンパイル成功）。`qjs` 実行時に `node:fs` / `node_modules` 非対応のため `RE` として記録 |
