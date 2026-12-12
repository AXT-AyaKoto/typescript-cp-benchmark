---
name: add-benchmark-case
description: Use when creating or adding a new competitive programming benchmark problem (solution code, deterministic input generator or static input, expected output, and meta.toml) to benchmarks/<problem-id>/ in typescript-cp-benchmark.
---

# Add Benchmark Case

Add a new self-contained benchmark problem under `benchmarks/<problem-id>/` and verify it against the baseline environments.

## 1. Directory Layout

Create `benchmarks/<problem-id>/` (use lowercase kebab-case, e.g., `dp-knapsack` or `sample-libs`):

- **Generator mode** (`input_mode = "generator"`):
  - `meta.toml`
  - `Main.ts`
  - `generate.ts`
  - `expected.txt`
- **Static mode** (`input_mode = "static"`):
  - `meta.toml`
  - `Main.ts`
  - `input.txt` (or custom `input_file`)
  - `expected.txt` (or custom `expected_file`)

Never redistribute official AtCoder test cases. Always generate synthetic inputs deterministically or author small self-contained inputs.

## 2. `meta.toml` Schema

```toml
id = "<problem-id>"
title = "<short descriptive title>"
time_limit_ms = 2000
memory_limit_mb = 1024
input_mode = "generator" # "generator" | "static"
generator_cmd = "bun run generate.ts" # required when input_mode = "generator"
# input_file = "input.txt"            # optional when input_mode = "static" (default: "input.txt")
# expected_file = "expected.txt"      # optional (default: "expected.txt")
```

- `id`: Must match the directory name `<problem-id>`.
- `time_limit_ms`: Wall-time limit in milliseconds (e.g., `2000` or `3000`).
- `memory_limit_mb`: Container memory limit (`--memory` and `--memory-swap`) in MiB (default benchmark standard is `1024`).

## 3. `Main.ts` Conventions & Compatibility

Follow the `SPEC.md` §2 standard I/O convention so all environments are evaluated uniformly:

```ts
import { readFileSync } from "node:fs";

function Main(inputText: string): void {
  // Parse inputText and print result with console.log()
}

Main(readFileSync("/dev/stdin", "utf8"));
```

### TypeScript & Library Guidelines

- **Type-stripping compatibility** (unless the problem specifically tests compiler features):
  - Avoid `enum`, `namespace`, and constructor parameter properties (`constructor(public x: number)`), as Node.js native type stripping (`node-latest-strip`) rejects them.
  - Prefer `import type` for type-only imports (`--verbatimModuleSyntax` is enabled in Bun baseline `tsc` flags).
- **Usable libraries** (available in Node/Bun/GraalJS/AntJS/scriptc environments; excluded in `perry`, `porffor`, `static-hermes`, `quickjs-ng`):
  - `@ayaexptech/arcane` (`https://jsr.io/@ayaexptech/arcane`)
  - `ac-library-js` (`0.1.1`)
  - `data-structure-typed` (`2.0.4`)
  - `immutable` (`5.1.3`)
  - `lodash` (`4.17.21`, with `@types/lodash`)
  - `mathjs` (`14.7.0`)
  - `tstl` (`3.0.0`)
- Keep pure-TS problems free of external packages unless specifically testing library compatibility (like `sample-libs`).
- **Shared utilities**: Reusable helpers under `benchmarks/_shared/` (such as `import { InputScanner } from "../_shared/input-scanner.ts";`) are automatically inlined into `/judge/Main.ts` by `scripts/bench.ts` so every environment receives a self-contained single file.

## 4. Deterministic `generate.ts` (`generator` mode)

- Write the generated test input to **stdout** (e.g., `process.stdout.write(chunks.join(""))`).
- Use a **fixed-seed PRNG** (e.g., xorshift32 / mulberry32 / splitmix32) — never `Math.random()`.
- Avoid `bun`-only or `node`-only APIs in `generate.ts` if possible, or verify `bun run generate.ts` produces identical output across runs.
- Keep input generation fast (< 2s) and size reasonable (typically 1–10 MiB for heavy benchmarks).

## 5. Generate & Verify `expected.txt`

1. Either use the built-in helper to compile and run `Main.ts` inside the `baseline-node22-tsc59` container:
   ```bash
   bun run gen-expected <problem-id>
   # Or generate for all scaffolded problems missing expected.txt:
   bun run gen-expected --all-missing
   ```
   Or generate locally:
   ```bash
   cd benchmarks/<problem-id>
   bun run generate.ts > /tmp/<problem-id>-input.txt
   bun run Main.ts < /tmp/<problem-id>-input.txt > expected.txt
   ```
2. **Oracle verification**: Independently verify `expected.txt` using a simple brute-force or alternate-implementation oracle (or cross-check `node` vs `bun` outputs) so `expected.txt` is guaranteed correct, not just self-consistent.
3. Clean up any temporary `/tmp/<problem-id>-input.txt` when done. (Note: scaffolded problems missing `Main.ts` or `expected.txt` are safely skipped with `[skip]` by `scripts/bench.ts`.)

## 6. Verify Inside Docker Baselines

Run the benchmark against both baselines (`baseline-node22-tsc59` and `baseline-bun12-tsc59`) and confirm both achieve `AC`:

```bash
bun run bench --env baseline-node22-tsc59,baseline-bun12-tsc59 --problem <problem-id> --runs 2
# Or if bun run is unavailable in your shell:
node scripts/bench.ts --env baseline-node22-tsc59,baseline-bun12-tsc59 --problem <problem-id> --runs 2
```

Check that:
- Both baselines report `AC`.
- `median_ms` is well within `time_limit_ms` (or intentionally near/above if testing TLE).
- `results/` is `.gitignore`d; do not commit generated `results/` artifacts.
