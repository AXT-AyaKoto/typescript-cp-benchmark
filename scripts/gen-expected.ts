import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  appendEnvArgs,
  bundleSharedImports,
  discoverEnvironments,
  discoverProblems,
  makeTempDir,
  prepareInput,
  readRunnerMeta,
  substitutePlaceholders,
  type EnvConfig,
  type ProblemMeta,
} from "./bench.ts";

interface GenExpectedOptions {
  problemIds: string[];
  allMissing: boolean;
  envId: string;
  platform: string | undefined;
  noCache: boolean;
  compileTimeoutMs: number;
  timeoutMs: number | undefined;
}

function parseArgs(argv: string[]): GenExpectedOptions {
  const opts: GenExpectedOptions = {
    problemIds: [],
    allMissing: false,
    envId: "baseline-node22-tsc59",
    platform: undefined,
    noCache: false,
    compileTimeoutMs: 120000,
    timeoutMs: undefined,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--all-missing":
        opts.allMissing = true;
        break;
      case "--env": {
        const val = argv[++i];
        if (!val) throw new Error("--env requires a value");
        opts.envId = val;
        break;
      }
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
      case "--timeout-ms": {
        const val = Number(argv[++i]);
        if (!Number.isInteger(val) || val < 1000) {
          throw new Error("--timeout-ms must be an integer >= 1000");
        }
        opts.timeoutMs = val;
        break;
      }
      case "-h":
      case "--help":
        console.log(`Usage: bun run gen-expected [options] <problem-id...>

Options:
  --all-missing                Generate expected.txt for all problems with Main.ts missing expected.txt
  --env <env-id>               Environment to run Main.ts in (default: baseline-node22-tsc59)
  --platform <platform>        Docker platform (e.g. linux/amd64, linux/arm64)
  --no-cache                   Regenerate cached inputs
  --compile-timeout-ms <ms>    Compile timeout in ms (default: 120000)
  --timeout-ms <ms>            Run timeout in ms (default: max(time_limit_ms, 60000))
`);
        process.exit(0);
      default:
        if (arg.startsWith("-")) {
          throw new Error(`Unknown option: ${arg}`);
        }
        opts.problemIds.push(arg);
        break;
    }
  }

  return opts;
}

function ensureImage(repoRoot: string, envId: string, platform: string | undefined): void {
  const imageTag = `ts-cp-bench-${envId}`;
  const inspect = spawnSync("docker", ["image", "inspect", imageTag], { stdio: "ignore" });
  if (inspect.status === 0) return;

  console.log(`[build] Image ${imageTag} not found; building...`);
  const args = [
    "build",
    "--build-arg",
    `ENV_DIR=environments/${envId}`,
    "-f",
    "docker/Dockerfile",
    "-t",
    imageTag,
  ];
  if (platform) args.push("--platform", platform);
  args.push(".");

  const res = spawnSync("docker", args, { cwd: repoRoot, stdio: "inherit" });
  if (res.status !== 0) {
    throw new Error(`Failed to build Docker image ${imageTag}`);
  }
}

function generateExpectedForProblem(
  repoRoot: string,
  env: EnvConfig,
  problem: { dir: string; meta: ProblemMeta },
  opts: GenExpectedOptions
): void {
  const mainPath = path.join(problem.dir, "Main.ts");
  if (!fs.existsSync(mainPath)) {
    throw new Error(`Missing Main.ts for ${problem.meta.id}: ${mainPath}`);
  }

  const inputPath = prepareInput(repoRoot, problem, opts.noCache);
  const imageTag = `ts-cp-bench-${env.id}`;
  const sourceFileName = env.source_file ?? "Main.ts";

  const workdir = makeTempDir("ts-cp-genexp-");
  const ioDir = makeTempDir("ts-cp-genexp-io-");

  try {
    const destSource = path.join(workdir, sourceFileName);
    fs.writeFileSync(destSource, bundleSharedImports(mainPath), "utf8");
    fs.chmodSync(destSource, 0o666);

    const rawCompileCmd = (env.compile_cmd ?? "").trim();
    if (rawCompileCmd.length > 0) {
      const compileCmd = substitutePlaceholders(rawCompileCmd, problem.meta.memory_limit_mb);
      const cArgs = ["run", "--rm", "--network=none"];
      if (opts.platform) cArgs.push("--platform", opts.platform);
      appendEnvArgs(cArgs, env.compile_env);
      cArgs.push(
        "-v",
        `${workdir}:/judge`,
        "-v",
        `${ioDir}:/io`,
        imageTag,
        "/usr/local/bin/container-runner.sh",
        "compile",
        "--cmd",
        compileCmd,
        "--timeout-ms",
        String(opts.compileTimeoutMs),
        "--meta",
        "/io/compile-meta.json"
      );

      const cRes = spawnSync("docker", cArgs, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
      const cMeta = readRunnerMeta(path.join(ioDir, "compile-meta.json"));
      if (!cMeta || cRes.status !== 0 || cMeta.exit_code !== 0 || cMeta.timed_out) {
        const err = cMeta?.stderr_tail || cRes.stderr || cRes.stdout || "";
        throw new Error(`Compile failed for ${problem.meta.id}:\n${err}`);
      }
    }

    const memMb = problem.meta.memory_limit_mb;
    const memBytes = memMb * 1024 * 1024;
    const runCmd = substitutePlaceholders(env.run_cmd, memMb);
    const rArgs = [
      "run",
      "--rm",
      "--cpus=1",
      `--memory=${memMb}m`,
      `--memory-swap=${memMb}m`,
      "--ulimit",
      `stack=${memBytes}:${memBytes}`,
      "--network=none",
    ];
    if (opts.platform) rArgs.push("--platform", opts.platform);
    appendEnvArgs(rArgs, env.run_env);
    rArgs.push(
      "-v",
      `${workdir}:/judge`,
      "-v",
      `${ioDir}:/io`,
      "-v",
      `${inputPath}:/io/input.txt:ro`,
      imageTag,
      "/usr/local/bin/container-runner.sh",
      "run",
      "--cmd",
      runCmd,
      "--timeout-ms",
      String(opts.timeoutMs ?? Math.max(problem.meta.time_limit_ms, 60000)),
      "--input",
      "/io/input.txt",
      "--output",
      "/io/output.txt",
      "--meta",
      "/io/run-meta.json"
    );

    const rRes = spawnSync("docker", rArgs, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    const rMeta = readRunnerMeta(path.join(ioDir, "run-meta.json"));
    if (!rMeta || rRes.status !== 0 || rMeta.exit_code !== 0 || rMeta.timed_out) {
      const err = rMeta?.stderr_tail || rRes.stderr || rRes.stdout || "";
      throw new Error(
        `Run failed for ${problem.meta.id} (exit=${rMeta?.exit_code ?? rRes.status}, timed_out=${rMeta?.timed_out}):\n${err}`
      );
    }

    const outputPath = path.join(ioDir, "output.txt");
    if (!fs.existsSync(outputPath)) {
      throw new Error(`No output.txt produced for ${problem.meta.id}`);
    }

    const expectedPath = path.join(problem.dir, problem.meta.expected_file ?? "expected.txt");
    fs.copyFileSync(outputPath, expectedPath);
    const stat = fs.statSync(expectedPath);
    const content = fs.readFileSync(expectedPath, "utf8");
    const lineCount = content === "" ? 0 : content.replace(/\n$/, "").split("\n").length;
    console.log(
      `[gen-expected] ${problem.meta.id} -> ${path.relative(repoRoot, expectedPath)} (${stat.size} bytes, ${lineCount} lines, ${rMeta.wall_ms} ms)`
    );
  } finally {
    fs.rmSync(workdir, { recursive: true, force: true });
    fs.rmSync(ioDir, { recursive: true, force: true });
  }
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.allMissing && opts.problemIds.length === 0) {
    console.error("Specify one or more <problem-id> arguments or --all-missing.");
    process.exit(1);
  }

  const repoRoot = process.cwd();
  const envs = discoverEnvironments(repoRoot, [opts.envId]);
  if (envs.length === 0) {
    console.error(`Environment not found: ${opts.envId}`);
    process.exit(1);
  }
  const env = envs[0];

  const problems = discoverProblems(repoRoot, opts.allMissing ? null : opts.problemIds);
  const targets = opts.allMissing
    ? problems.filter((p) => {
        const hasMain = fs.existsSync(path.join(p.dir, "Main.ts"));
        const hasExpected = fs.existsSync(path.join(p.dir, p.meta.expected_file ?? "expected.txt"));
        return hasMain && !hasExpected;
      })
    : problems;

  if (targets.length === 0) {
    console.log("No target problems found.");
    return;
  }

  ensureImage(repoRoot, env.id, opts.platform);

  for (const p of targets) {
    generateExpectedForProblem(repoRoot, env, p, opts);
  }
}

main();
