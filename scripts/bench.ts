import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  generateReport,
  type BenchmarkProblemInfo,
  type BenchmarkRawResult,
  type EnvironmentResult,
  type JudgeStatus,
  type ProblemResult,
  type RunSample,
} from "./report.ts";

export interface EnvConfig {
  id: string;
  name: string;
  category: string;
  source_file?: string;
  compile_cmd?: string;
  run_cmd: string;
  compile_env?: Record<string, string>;
  run_env?: Record<string, string>;
}

export interface ProblemMeta {
  id: string;
  title: string;
  time_limit_ms: number;
  memory_limit_mb: number;
  input_mode: "generator" | "static";
  generator_cmd?: string;
  input_file?: string;
  expected_file?: string;
}

interface CliOptions {
  envs: string[] | null;
  problems: string[] | null;
  runs: number;
  buildOnly: boolean;
  skipBuild: boolean;
  cooldownMs: number;
  strictCompare: boolean;
  platform: string | undefined;
  noCache: boolean;
  compileTimeoutMs: number;
  hardTimeoutMs: number;
}

export interface RunnerMeta {
  exit_code: number;
  wall_ms: number;
  peak_rss_kb: number;
  timed_out: boolean;
  killed?: boolean;
  stderr_tail: string;
}

function parseTomlFallback(content: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let currentSection: Record<string, unknown> = root;

  const stripComment = (line: string): string => {
    let inSingle = false;
    let inDouble = false;
    let escaped = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\" && inDouble) {
        escaped = true;
        continue;
      }
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
      } else if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
      } else if (ch === "#" && !inSingle && !inDouble) {
        return line.slice(0, i);
      }
    }
    return line;
  };

  const splitArrayItems = (inner: string): string[] => {
    const items: string[] = [];
    let current = "";
    let inSingle = false;
    let inDouble = false;
    let escaped = false;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (escaped) {
        current += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\" && inDouble) {
        current += ch;
        escaped = true;
        continue;
      }
      if (ch === "'" && !inDouble) {
        inSingle = !inSingle;
        current += ch;
      } else if (ch === '"' && !inSingle) {
        inDouble = !inDouble;
        current += ch;
      } else if (ch === "," && !inSingle && !inDouble) {
        if (current.trim().length > 0) items.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    if (current.trim().length > 0) items.push(current.trim());
    return items;
  };

  const unquoteKey = (rawKey: string): string => {
    const k = rawKey.trim();
    if (k.length >= 2 && ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'")))) {
      return k.slice(1, -1);
    }
    return k;
  };

  const parseValue = (raw: string): unknown => {
    const val = raw.trim();
    if (val === "true") return true;
    if (val === "false") return false;
    if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val);
    if (val.length >= 2 && val.startsWith('"') && val.endsWith('"')) {
      return val.slice(1, -1).replace(/\\([nrt"\\])/g, (_, ch: string) => {
        switch (ch) {
          case "n":
            return "\n";
          case "r":
            return "\r";
          case "t":
            return "\t";
          case '"':
            return '"';
          case "\\":
            return "\\";
          default:
            return ch;
        }
      });
    }
    if (val.length >= 2 && val.startsWith("'") && val.endsWith("'")) {
      return val.slice(1, -1);
    }
    if (val.length >= 2 && val.startsWith("[") && val.endsWith("]")) {
      const inner = val.slice(1, -1).trim();
      if (!inner) return [];
      return splitArrayItems(inner).map((item) => parseValue(item));
    }
    return val;
  };

  for (const rawLine of content.split(/\r?\n/)) {
    const line = stripComment(rawLine).trim();
    if (!line) continue;

    if (line.startsWith("[") && line.endsWith("]")) {
      const sectionName = unquoteKey(line.slice(1, -1));
      if (!root[sectionName] || typeof root[sectionName] !== "object") {
        root[sectionName] = {};
      }
      currentSection = root[sectionName] as Record<string, unknown>;
      continue;
    }

    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = unquoteKey(line.slice(0, eqIdx));
    const val = line.slice(eqIdx + 1).trim();
    currentSection[key] = parseValue(val);
  }

  return root;
}

export function parseToml<T>(content: string): T {
  const bunGlobal = (globalThis as { Bun?: { TOML?: { parse: (s: string) => unknown } } }).Bun;
  if (bunGlobal?.TOML?.parse) {
    return bunGlobal.TOML.parse(content) as T;
  }
  return parseTomlFallback(content) as T;
}

function parseCliArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    envs: null,
    problems: null,
    runs: 3,
    buildOnly: false,
    skipBuild: false,
    cooldownMs: 0,
    strictCompare: false,
    platform: undefined,
    noCache: false,
    compileTimeoutMs: 120000,
    hardTimeoutMs: 30000,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--env": {
        const val = argv[++i];
        if (!val) throw new Error("--env requires a value");
        const list = val.split(",").map((s) => s.trim()).filter(Boolean);
        opts.envs = opts.envs ? [...opts.envs, ...list] : list;
        break;
      }
      case "--problem": {
        const val = argv[++i];
        if (!val) throw new Error("--problem requires a value");
        const list = val.split(",").map((s) => s.trim()).filter(Boolean);
        opts.problems = opts.problems ? [...opts.problems, ...list] : list;
        break;
      }
      case "--runs": {
        const val = Number(argv[++i]);
        if (!Number.isInteger(val) || val < 1) throw new Error("--runs must be a positive integer");
        opts.runs = val;
        break;
      }
      case "--build-only":
        opts.buildOnly = true;
        break;
      case "--skip-build":
        opts.skipBuild = true;
        break;
      case "--cooldown-ms": {
        const val = Number(argv[++i]);
        if (!Number.isFinite(val) || val < 0) throw new Error("--cooldown-ms must be >= 0");
        opts.cooldownMs = val;
        break;
      }
      case "--strict-compare":
        opts.strictCompare = true;
        break;
      case "--platform": {
        const val = argv[++i];
        if (!val) throw new Error("--platform requires a value");
        opts.platform = val;
        break;
      }
      case "--no-cache":
        opts.noCache = true;
        break;
      case "--compile-timeout-ms": {
        const val = Number(argv[++i]);
        if (!Number.isInteger(val) || val < 1000) {
          throw new Error("--compile-timeout-ms must be an integer >= 1000");
        }
        opts.compileTimeoutMs = val;
        break;
      }
      case "--hard-timeout-ms": {
        const val = Number(argv[++i]);
        if (!Number.isInteger(val) || val < 1000) {
          throw new Error("--hard-timeout-ms must be an integer >= 1000");
        }
        opts.hardTimeoutMs = val;
        break;
      }
      case "-h":
      case "--help":
        console.log(`Usage: bun run bench [options]

Options:
  --env <id1,id2>              Filter environments (comma-separated)
  --problem <id1,id2>          Filter problems (comma-separated)
  --runs <N>                   Number of runs per problem (default: 3)
  --build-only                 Only build Docker images, do not run benchmarks
  --skip-build                 Skip Docker build, use existing images
  --cooldown-ms <ms>           Sleep between runs/problems/envs (default: 0)
  --strict-compare             Disable trailing whitespace/newline normalization
  --platform <platform>        Docker platform (e.g. linux/amd64, linux/arm64)
  --no-cache                   Pass --no-cache to docker build and regenerate inputs
  --compile-timeout-ms <ms>    Compile timeout in ms (default: 120000)
  --hard-timeout-ms <ms>       Hard timeout per run before killing TLE process (default: 30000)
`);
        process.exit(0);
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  return opts;
}

function sleepSync(ms: number): void {
  if (ms <= 0) return;
  const sab = new SharedArrayBuffer(4);
  const int32 = new Int32Array(sab);
  Atomics.wait(int32, 0, 0, ms);
}

export function substitutePlaceholders(cmd: string, memoryLimitMb: number): string {
  const mb = memoryLimitMb;
  const kb = mb * 1024;
  const b = kb * 1024;
  return cmd
    .replace(/\{memory:mb\}/g, String(mb))
    .replace(/\{memory:kb\}/g, String(kb))
    .replace(/\{memory:b\}/g, String(b));
}

function normalizeOutput(text: string): string {
  const lines = text.split("\n").map((line) => line.replace(/[ \t\r]+$/, ""));
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

function outputsMatch(actual: string, expected: string, strict: boolean): boolean {
  if (strict) {
    return actual === expected;
  }
  return normalizeOutput(actual) === normalizeOutput(expected);
}

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function discoverEnvironments(repoRoot: string, filter: string[] | null): EnvConfig[] {
  const envsDir = path.join(repoRoot, "environments");
  if (!fs.existsSync(envsDir)) return [];

  const entries = fs
    .readdirSync(envsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const configs: EnvConfig[] = [];
  for (const dirName of entries) {
    const tomlPath = path.join(envsDir, dirName, "env.toml");
    if (!fs.existsSync(tomlPath)) continue;
    const parsed = parseToml<EnvConfig>(fs.readFileSync(tomlPath, "utf8"));
    if (!parsed.id) parsed.id = dirName;
    if (filter && !filter.includes(parsed.id)) continue;
    configs.push(parsed);
  }
  return configs;
}

export function discoverProblems(
  repoRoot: string,
  filter: string[] | null
): Array<{ dir: string; meta: ProblemMeta }> {
  const benchDir = path.join(repoRoot, "benchmarks");
  if (!fs.existsSync(benchDir)) return [];

  const entries = fs
    .readdirSync(benchDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const problems: Array<{ dir: string; meta: ProblemMeta }> = [];
  for (const dirName of entries) {
    const problemDir = path.join(benchDir, dirName);
    const tomlPath = path.join(problemDir, "meta.toml");
    if (!fs.existsSync(tomlPath)) continue;
    const parsed = parseToml<ProblemMeta>(fs.readFileSync(tomlPath, "utf8"));
    if (!parsed.id) parsed.id = dirName;
    if (filter && !filter.includes(parsed.id)) continue;
    problems.push({ dir: problemDir, meta: parsed });
  }
  return problems;
}

export function prepareInput(
  repoRoot: string,
  problem: { dir: string; meta: ProblemMeta },
  noCache: boolean
): string {
  const { dir, meta } = problem;
  if (meta.input_mode === "static") {
    const staticPath = path.join(dir, meta.input_file ?? "input.txt");
    if (!fs.existsSync(staticPath)) {
      throw new Error(`Static input file not found for ${meta.id}: ${staticPath}`);
    }
    return staticPath;
  }

  if (!meta.generator_cmd) {
    throw new Error(`Problem ${meta.id} has input_mode="generator" but no generator_cmd`);
  }

  const cacheDir = path.join(repoRoot, ".cache", "inputs");
  fs.mkdirSync(cacheDir, { recursive: true });
  const cachedPath = path.join(cacheDir, `${meta.id}.txt`);

  if (!noCache && fs.existsSync(cachedPath)) {
    return cachedPath;
  }

  console.log(`[input] Generating input for ${meta.id}: ${meta.generator_cmd}`);
  const res = spawnSync("sh", ["-c", meta.generator_cmd], {
    cwd: dir,
    maxBuffer: 256 * 1024 * 1024,
    encoding: "utf8",
  });
  if (res.status !== 0) {
    throw new Error(
      `Generator failed for ${meta.id} (exit ${res.status}): ${res.stderr || res.error?.message || ""}`
    );
  }
  fs.writeFileSync(cachedPath, res.stdout ?? "", "utf8");
  return cachedPath;
}

function buildDockerImage(
  repoRoot: string,
  envId: string,
  opts: CliOptions
): { ok: boolean; ms: number; error?: string } {
  const imageTag = `ts-cp-bench-${envId}`;
  const args = [
    "build",
    "--build-arg",
    `ENV_DIR=environments/${envId}`,
    "-f",
    "docker/Dockerfile",
    "-t",
    imageTag,
  ];
  if (opts.platform) {
    args.push("--platform", opts.platform);
  }
  if (opts.noCache) {
    args.push("--no-cache");
  }
  args.push(".");

  console.log(`[build] Building ${imageTag} ...`);
  const start = Date.now();
  const res = spawnSync("docker", args, {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  const ms = Date.now() - start;

  if (res.status !== 0) {
    const errText = `${res.stderr ?? ""}\n${res.stdout ?? ""}`.trim();
    console.error(`[build] FAILED ${imageTag} (${ms} ms)`);
    return { ok: false, ms, error: errText.slice(-4096) };
  }

  console.log(`[build] OK ${imageTag} (${ms} ms)`);
  return { ok: true, ms };
}

export function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  fs.chmodSync(dir, 0o777);
  return dir;
}

export function appendEnvArgs(args: string[], envMap?: Record<string, string>): void {
  if (!envMap) return;
  for (const [k, v] of Object.entries(envMap)) {
    args.push("-e", `${k}=${String(v)}`);
  }
}

export function readRunnerMeta(metaPath: string): RunnerMeta | null {
  if (!fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(metaPath, "utf8")) as RunnerMeta;
  } catch {
    return null;
  }
}

export function bundleSharedImports(sourcePath: string): string {
  const raw = fs.readFileSync(sourcePath, "utf8");
  const sharedImportRe =
    /^import\s+(?:type\s+)?\{[^}]+\}\s+from\s+["'](\.\.\/_shared\/[^"']+)["'];?\r?\n?/gm;

  const specifiers: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = sharedImportRe.exec(raw)) !== null) {
    specifiers.push(match[1]);
  }

  if (specifiers.length === 0) {
    return raw;
  }

  const sourceDir = path.dirname(sourcePath);
  const seenPaths = new Set<string>();
  const inlinedBlocks: string[] = [];

  for (const spec of specifiers) {
    let resolved = path.resolve(sourceDir, spec);
    if (!fs.existsSync(resolved) && !path.extname(resolved) && fs.existsSync(`${resolved}.ts`)) {
      resolved = `${resolved}.ts`;
    }
    if (!fs.existsSync(resolved)) {
      throw new Error(`Shared module not found for import "${spec}" in ${sourcePath}: ${resolved}`);
    }
    if (seenPaths.has(resolved)) continue;
    seenPaths.add(resolved);

    const moduleText = fs
      .readFileSync(resolved, "utf8")
      .replace(
        /^(export\s+)(class|function|const|let|var|type|interface|abstract\s+class)\b/gm,
        "$2"
      )
      .trim();

    inlinedBlocks.push(`// --- inlined from ${spec} ---\n${moduleText}`);
  }

  const stripped = raw.replace(sharedImportRe, "");
  const inlinePayload = `${inlinedBlocks.join("\n\n")}\n\n`;

  const remainingImportRe = /^import\s+[^\r\n]+(?:\r?\n|$)/gm;
  let lastImportEnd = 0;
  while (remainingImportRe.exec(stripped) !== null) {
    lastImportEnd = remainingImportRe.lastIndex;
  }

  if (lastImportEnd === 0) {
    return `${inlinePayload}${stripped.replace(/^\r?\n+/, "")}`;
  }

  const before = stripped.slice(0, lastImportEnd).replace(/[\r\n]+$/, "");
  const after = stripped.slice(lastImportEnd).replace(/^[\r\n]+/, "");
  return `${before}\n\n${inlinePayload}${after}`;
}

function runProblemForEnv(
  env: EnvConfig,
  problem: { dir: string; meta: ProblemMeta },
  inputPath: string,
  expectedText: string,
  opts: CliOptions
): ProblemResult {
  const imageTag = `ts-cp-bench-${env.id}`;
  const sourceFileName = env.source_file ?? "Main.ts";
  const hostSourcePath = path.join(problem.dir, "Main.ts");
  if (!fs.existsSync(hostSourcePath)) {
    return {
      problem_id: problem.meta.id,
      status: "CE",
      compile_ms: 0,
      compile_peak_rss_kb: 0,
      median_ms: null,
      min_ms: null,
      max_ms: null,
      peak_rss_kb: null,
      runs: [],
      detail: `Missing Main.ts at ${hostSourcePath}`,
    };
  }

  const compileWorkdir = makeTempDir("ts-cp-compile-");
  const compileIoDir = makeTempDir("ts-cp-cio-");

  try {
    const destSourcePath = path.join(compileWorkdir, sourceFileName);
    const bundledSource = bundleSharedImports(hostSourcePath);
    fs.writeFileSync(destSourcePath, bundledSource, "utf8");
    fs.chmodSync(destSourcePath, 0o666);

    let compileMs = 0;
    let compilePeakRssKb = 0;
    let compileStderrTail = "";

    const rawCompileCmd = (env.compile_cmd ?? "").trim();
    if (rawCompileCmd.length > 0) {
      const compileCmd = substitutePlaceholders(rawCompileCmd, problem.meta.memory_limit_mb);
      const dockerArgs = ["run", "--rm", "--network=none"];
      if (opts.platform) {
        dockerArgs.push("--platform", opts.platform);
      }
      appendEnvArgs(dockerArgs, env.compile_env);
      dockerArgs.push(
        "-v",
        `${compileWorkdir}:/judge`,
        "-v",
        `${compileIoDir}:/io`,
        imageTag,
        "/usr/local/bin/container-runner.sh",
        "compile",
        "--cmd",
        compileCmd,
        "--timeout-ms",
        String(opts.compileTimeoutMs),
        "--meta",
        "/io/meta.json"
      );

      const cRes = spawnSync("docker", dockerArgs, {
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      });

      const meta = readRunnerMeta(path.join(compileIoDir, "meta.json"));
      if (!meta || cRes.status !== 0 || meta.exit_code !== 0 || meta.timed_out) {
        compileMs = meta?.wall_ms ?? 0;
        compilePeakRssKb = meta?.peak_rss_kb ?? 0;
        compileStderrTail =
          meta?.stderr_tail || `${cRes.stderr ?? ""}\n${cRes.stdout ?? ""}`.trim().slice(-4096);
        const detail = meta?.timed_out
          ? `Compile timed out after ${opts.compileTimeoutMs} ms`
          : `Compile failed (exit ${meta?.exit_code ?? cRes.status ?? -1})`;
        return {
          problem_id: problem.meta.id,
          status: "CE",
          compile_ms: compileMs,
          compile_peak_rss_kb: compilePeakRssKb,
          compile_stderr_tail: compileStderrTail,
          median_ms: null,
          min_ms: null,
          max_ms: null,
          peak_rss_kb: null,
          runs: [],
          detail: `${detail}\n${compileStderrTail}`.trim(),
        };
      }

      compileMs = meta.wall_ms;
      compilePeakRssKb = meta.peak_rss_kb;
      compileStderrTail = meta.stderr_tail;
    }

    const runCmd = substitutePlaceholders(env.run_cmd, problem.meta.memory_limit_mb);
    const samples: RunSample[] = [];
    const memMb = problem.meta.memory_limit_mb;
    const effectiveHardTimeoutMs = Math.max(opts.hardTimeoutMs, problem.meta.time_limit_ms);

    for (let r = 1; r <= opts.runs; r++) {
      const runWorkdir = makeTempDir("ts-cp-run-");
      const runIoDir = makeTempDir("ts-cp-rio-");

      try {
        fs.cpSync(compileWorkdir, runWorkdir, { recursive: true, verbatimSymlinks: true });
        fs.chmodSync(runWorkdir, 0o777);

        const memBytes = memMb * 1024 * 1024;
        const dockerArgs = [
          "run",
          "--rm",
          "--cpus=1",
          `--memory=${memMb}m`,
          `--memory-swap=${memMb}m`,
          "--ulimit",
          `stack=${memBytes}:${memBytes}`,
          "--network=none",
        ];
        if (opts.platform) {
          dockerArgs.push("--platform", opts.platform);
        }
        appendEnvArgs(dockerArgs, env.run_env);
        dockerArgs.push(
          "-v",
          `${runWorkdir}:/judge`,
          "-v",
          `${runIoDir}:/io`,
          "-v",
          `${inputPath}:/io/input.txt:ro`,
          imageTag,
          "/usr/local/bin/container-runner.sh",
          "run",
          "--cmd",
          runCmd,
          "--timeout-ms",
          String(problem.meta.time_limit_ms),
          "--hard-timeout-ms",
          String(effectiveHardTimeoutMs),
          "--input",
          "/io/input.txt",
          "--output",
          "/io/output.txt",
          "--meta",
          "/io/meta.json"
        );

        const dRes = spawnSync("docker", dockerArgs, {
          encoding: "utf8",
          maxBuffer: 16 * 1024 * 1024,
        });

        const meta = readRunnerMeta(path.join(runIoDir, "meta.json"));
        const outFile = path.join(runIoDir, "output.txt");
        const actualText = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8") : "";

        let status: JudgeStatus = "AC";
        let detail: string | undefined;

        const exitCode = meta?.exit_code ?? dRes.status ?? -1;
        const wallMs = meta?.wall_ms ?? 0;
        const peakRssKb = meta?.peak_rss_kb ?? 0;
        const runnerKilled = meta?.killed ?? meta?.timed_out ?? false;
        let killed = false;
        let outputMatched: boolean | null = null;

        if ((dRes.status === 137 || exitCode === 137) && !runnerKilled) {
          status = "MLE";
          detail = `OOM killed (exit 137, peak RSS ${peakRssKb} KiB)`;
        } else if (runnerKilled || (meta !== null && wallMs > effectiveHardTimeoutMs)) {
          status = "TLE";
          killed = true;
          detail = `Killed at hard timeout ${effectiveHardTimeoutMs} ms (wall ${wallMs} ms)`;
        } else if (!meta) {
          status = "RE";
          detail = `Runner metadata missing (docker exit ${dRes.status}): ${dRes.stderr ?? ""}`.trim();
        } else if (peakRssKb > memMb * 1024) {
          status = "MLE";
          detail = `Peak RSS ${peakRssKb} KiB > limit ${memMb * 1024} KiB`;
        } else if (exitCode !== 0) {
          status = "RE";
          detail = `Non-zero exit code ${exitCode}`;
        } else {
          outputMatched = outputsMatch(actualText, expectedText, opts.strictCompare);
          if (wallMs > problem.meta.time_limit_ms) {
            status = "TLE";
            detail = `Wall time ${wallMs} ms > limit ${problem.meta.time_limit_ms} ms (${
              outputMatched ? "output matched" : "output mismatch"
            })`;
          } else if (!outputMatched) {
            status = "WA";
            detail = `Output mismatch (actual ${actualText.length} bytes vs expected ${expectedText.length} bytes)`;
          }
        }

        samples.push({
          run_index: r,
          status,
          exit_code: exitCode,
          wall_ms: wallMs,
          peak_rss_kb: peakRssKb,
          timed_out: killed || status === "TLE",
          killed,
          output_matched: outputMatched,
          stderr_tail: meta?.stderr_tail || dRes.stderr?.slice(-1024) || undefined,
          detail,
        });
      } finally {
        fs.rmSync(runWorkdir, { recursive: true, force: true });
        fs.rmSync(runIoDir, { recursive: true, force: true });
      }

      if (opts.cooldownMs > 0 && r < opts.runs) {
        sleepSync(opts.cooldownMs);
      }
    }

    const firstFailure = samples.find((s) => s.status !== "AC");
    const overallStatus: JudgeStatus = firstFailure ? firstFailure.status : "AC";
    const wallTimes = samples.map((s) => s.wall_ms);
    const rssValues = samples.map((s) => s.peak_rss_kb);
    const anyKilled = samples.some((s) => s.killed === true);
    const checkedSamples = samples.filter((s) => s.output_matched !== null && s.output_matched !== undefined);
    const aggOutputMatched: boolean | null =
      checkedSamples.length > 0 ? checkedSamples.every((s) => s.output_matched === true) : null;

    return {
      problem_id: problem.meta.id,
      status: overallStatus,
      compile_ms: compileMs,
      compile_peak_rss_kb: compilePeakRssKb,
      compile_stderr_tail: compileStderrTail || undefined,
      hard_timeout_ms: effectiveHardTimeoutMs,
      killed: anyKilled,
      output_matched: aggOutputMatched,
      median_ms: computeMedian(wallTimes),
      min_ms: Math.min(...wallTimes),
      max_ms: Math.max(...wallTimes),
      peak_rss_kb: Math.max(...rssValues),
      runs: samples,
      detail: firstFailure?.detail,
    };
  } finally {
    fs.rmSync(compileWorkdir, { recursive: true, force: true });
    fs.rmSync(compileIoDir, { recursive: true, force: true });
  }
}

function main(): void {
  const opts = parseCliArgs(process.argv.slice(2));
  const repoRoot = process.cwd();

  const envs = discoverEnvironments(repoRoot, opts.envs);
  if (envs.length === 0) {
    console.error("No matching environments found under environments/*/env.toml");
    process.exit(1);
  }

  const allProblems = discoverProblems(repoRoot, opts.problems);
  if (allProblems.length === 0 && !opts.buildOnly) {
    console.error("No matching problems found under benchmarks/*/meta.toml");
    process.exit(1);
  }

  // Filter out scaffolded problems (missing Main.ts or expected.txt) and prepare inputs up front
  const problems: Array<{ dir: string; meta: ProblemMeta }> = [];
  const preparedInputs = new Map<string, { inputPath: string; expectedText: string }>();
  if (!opts.buildOnly) {
    for (const p of allProblems) {
      const mainPath = path.join(p.dir, "Main.ts");
      const expectedPath = path.join(p.dir, p.meta.expected_file ?? "expected.txt");
      const missing: string[] = [];
      if (!fs.existsSync(mainPath)) missing.push("Main.ts");
      if (!fs.existsSync(expectedPath)) missing.push(path.basename(expectedPath));
      if (missing.length > 0) {
        console.warn(`[skip] Problem ${p.meta.id} is scaffolded (missing ${missing.join(" and ")}); skipping.`);
        continue;
      }

      const inputPath = prepareInput(repoRoot, p, opts.noCache);
      problems.push(p);
      preparedInputs.set(p.meta.id, {
        inputPath,
        expectedText: fs.readFileSync(expectedPath, "utf8"),
      });
    }

    if (problems.length === 0) {
      console.log("No runnable problems found (all matching problems are scaffolded).");
      return;
    }
  }

  const envResults: EnvironmentResult[] = [];

  for (let ei = 0; ei < envs.length; ei++) {
    const env = envs[ei];
    let buildOk = true;
    let buildMs = 0;
    let buildError: string | undefined;

    if (!opts.skipBuild) {
      const bRes = buildDockerImage(repoRoot, env.id, opts);
      buildOk = bRes.ok;
      buildMs = bRes.ms;
      buildError = bRes.error;
    }

    const problemMap: Record<string, ProblemResult> = {};

    if (!opts.buildOnly) {
      for (let pi = 0; pi < problems.length; pi++) {
        const p = problems[pi];
        if (!buildOk) {
          problemMap[p.meta.id] = {
            problem_id: p.meta.id,
            status: "BUILD_ERR",
            compile_ms: 0,
            compile_peak_rss_kb: 0,
            median_ms: null,
            min_ms: null,
            max_ms: null,
            peak_rss_kb: null,
            runs: [],
            detail: buildError,
          };
          continue;
        }

        const io = preparedInputs.get(p.meta.id)!;
        process.stdout.write(`[run] ${env.id} / ${p.meta.id} (${opts.runs} runs)... `);
        const res = runProblemForEnv(env, p, io.inputPath, io.expectedText, opts);
        problemMap[p.meta.id] = res;
        console.log(
          `${res.status} (median=${res.median_ms ?? "-"}ms, compile=${res.compile_ms}ms, rss=${
            res.peak_rss_kb ? (res.peak_rss_kb / 1024).toFixed(1) + "MiB" : "-"
          })`
        );

        if (opts.cooldownMs > 0 && pi < problems.length - 1) {
          sleepSync(opts.cooldownMs);
        }
      }
    }

    envResults.push({
      env_id: env.id,
      name: env.name ?? env.id,
      category: env.category ?? "unknown",
      build_ok: buildOk,
      build_ms: buildMs,
      build_error: buildError,
      problems: problemMap,
    });

    if (opts.cooldownMs > 0 && ei < envs.length - 1) {
      sleepSync(opts.cooldownMs);
    }
  }

  if (opts.buildOnly) {
    const failed = envResults.filter((e) => !e.build_ok);
    console.log(`\nBuild-only complete: ${envResults.length - failed.length}/${envResults.length} succeeded.`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
    return;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
  const outDir = path.join(repoRoot, "results", timestamp);
  fs.mkdirSync(outDir, { recursive: true });

  const cpus = os.cpus();
  const bunVer = (globalThis as { Bun?: { version?: string } }).Bun?.version;
  const runtimeStr = bunVer ? `bun ${bunVer}` : `node ${process.version}`;

  const problemInfos: BenchmarkProblemInfo[] = problems.map((p) => ({
    id: p.meta.id,
    title: p.meta.title ?? p.meta.id,
    time_limit_ms: p.meta.time_limit_ms,
    memory_limit_mb: p.meta.memory_limit_mb,
    input_mode: p.meta.input_mode,
  }));

  const raw: BenchmarkRawResult = {
    schema_version: 1,
    timestamp,
    host: {
      os: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpu: cpus[0]?.model ?? "unknown",
      platform: opts.platform,
      runtime: runtimeStr,
    },
    config: {
      runs: opts.runs,
      strict_compare: opts.strictCompare,
      cooldown_ms: opts.cooldownMs,
      compile_timeout_ms: opts.compileTimeoutMs,
      hard_timeout_ms: opts.hardTimeoutMs,
    },
    problems: problemInfos,
    environments: envResults,
  };

  const rawPath = path.join(outDir, "raw.json");
  fs.writeFileSync(rawPath, JSON.stringify(raw, null, 2), "utf8");

  const reportMd = generateReport(raw);
  const reportPath = path.join(outDir, "report.md");
  fs.writeFileSync(reportPath, reportMd, "utf8");

  console.log(`\nSaved raw results: ${rawPath}`);
  console.log(`Saved report:      ${reportPath}`);
}

const isMain =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main();
}
