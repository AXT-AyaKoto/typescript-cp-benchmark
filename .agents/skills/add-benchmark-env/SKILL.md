---
name: add-benchmark-env
description: Use when adding a new TypeScript compiler, runtime, or AOT environment to environments/<env-id>/ in typescript-cp-benchmark.
---

# Add Benchmark Environment

Add a new TypeScript execution environment under `environments/<env-id>/` without modifying the shared `docker/Dockerfile`.

## 1. Directory Layout

Create `environments/<env-id>/` containing:
- `env.toml` (required) — metadata, compile/run commands, and environment variables.
- `install.sh` (required) — root-level installation script executed once during `docker build`.
- `profile.sh` (optional) — sourced by `scripts/container-runner.sh` before both `compile` and `run` (e.g., to export `PATH`, `NODE_PATH`, `LIBRARY_PATH`).
- Any helper wrapper scripts (optional, e.g., `node.sh`) — copied to `/env/` in the container.

## 2. `env.toml` Schema

```toml
id = "<env-id>"
name = "<Human-readable name & version>"
category = "alternative" # baseline | compiler-upgrade | direct | aot | alternative
source_file = "Main.ts"  # optional, defaults to "Main.ts"

# Omit or set to "" for direct execution runtimes (skips compile phase)
compile_cmd = "tsc Main.ts --target ESNext --moduleResolution nodenext --module NodeNext --noEmitOnError"
run_cmd = "node Main.js"

[compile_env]
NO_COLOR = "1"

[run_env]
NO_COLOR = "1"
```

### Placeholders
`scripts/bench.ts` substitutes memory limit placeholders from `meta.toml`'s `memory_limit_mb` into both `compile_cmd` and `run_cmd`:
- `{memory:b}` — bytes (`memory_limit_mb * 1024 * 1024`)
- `{memory:kb}` — kibibytes (`memory_limit_mb * 1024`)
- `{memory:mb}` — mebibytes (`memory_limit_mb`)

## 3. `install.sh` Conventions

`docker/Dockerfile` runs `/env/install.sh` as `root` on `ubuntu:24.04` (with `bash`, `build-essential`, `ca-certificates`, `coreutils`, `curl`, `git`, `gnupg`, `jq`, `pkg-config`, `python3`, `time`, `unzip`, `wget`, `xz-utils` pre-installed).

1. **Multi-arch support (`amd64` / `arm64`)**:
   Detect architecture via `uname -m` (`x86_64` vs `aarch64`) or `dpkg --print-architecture` so local Apple Silicon (`arm64`) and GitHub Actions (`amd64`) both build cleanly.
2. **Use `/opt/judge-base/` for `/judge` files**:
   At runtime, `scripts/bench.ts` bind-mounts a host temp directory onto `/judge`. Anything placed directly in `/judge` during `docker build` would be hidden.
   Instead, put `package.json`, `tsconfig.json`, `node_modules/`, etc. in `/opt/judge-base/`. `scripts/container-runner.sh` automatically symlinks `/opt/judge-base/node_modules` -> `/judge/node_modules` and copies other `/opt/judge-base/*` entries into `/judge/`.
3. **Install Libraries**:
   When the runtime/compiler supports npm/JSR packages, install:
   - AtCoder 2025/10 libraries: `ac-library-js`, `data-structure-typed`, `immutable`, `lodash`, `mathjs`, `tstl`, `@types/lodash` (pin versions if matching baseline, or latest for upgrade tracks).
   - `@ayaexptech/arcane` via JSR (`npx --yes jsr add @ayaexptech/arcane`, `bunx jsr add @ayaexptech/arcane`, or `npm install --registry=https://npm.jsr.io @jsr/ayaexptech__arcane` with a symlink to `node_modules/@ayaexptech/arcane`).
   - If the runtime cannot support external npm/JSR packages (e.g., AOT subsets like `perry`/`porffor` or non-Node engines like `static-hermes`/`quickjs-ng`), exclude them intentionally and document the exclusion reason.
4. **Offline Execution**:
   Both `compile` and `run` containers run with `--network=none`. Ensure all compilers, type definitions, and packages are fully installed into the image during `install.sh`.
5. **Cleanup**:
   Remove apt lists (`rm -rf /var/lib/apt/lists/*`) and temporary build files to keep image size small. Make sure binaries in `/usr/local/bin` or `/opt/...` are readable/executable by user `runner`.

## 4. Verification

1. Syntax-check all shell scripts:
   ```bash
   bash -n environments/<env-id>/install.sh
   # and profile.sh / wrapper scripts if present
   ```
2. Test Docker image build:
   ```bash
   bun run bench --env <env-id> --build-only
   ```
3. Run against benchmarks alongside a baseline:
   ```bash
   bun run bench --env baseline-node22-tsc59,<env-id> --runs 2
   ```
   (Or use `node scripts/bench.ts ...` if `bun run` is unavailable.)
   Verify `BUILD_ERR` does not occur and inspect `results/<timestamp>/report.md` for compatibility (`AC` / `CE` / `RE` / `WA`) and performance.

## 5. Update Documentation

After verifying the new environment, update:
- `docs/environments.md` — add the environment to the appropriate category table with its compile/run commands, architecture support, and compatibility notes.
- `docs/libraries.md` — add the environment to the per-environment library support & exclusion matrix.
