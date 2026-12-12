import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type JudgeStatus = "AC" | "WA" | "TLE" | "MLE" | "RE" | "CE" | "BUILD_ERR";

export interface RunSample {
  run_index: number;
  status: JudgeStatus;
  exit_code: number;
  wall_ms: number;
  peak_rss_kb: number;
  timed_out: boolean;
  stderr_tail?: string;
  detail?: string;
}

export interface ProblemResult {
  problem_id: string;
  status: JudgeStatus;
  compile_ms: number;
  compile_peak_rss_kb: number;
  compile_stderr_tail?: string;
  median_ms: number | null;
  min_ms: number | null;
  max_ms: number | null;
  peak_rss_kb: number | null;
  runs: RunSample[];
  detail?: string;
}

export interface EnvironmentResult {
  env_id: string;
  name: string;
  category: string;
  build_ok: boolean;
  build_ms: number;
  build_error?: string;
  problems: Record<string, ProblemResult>;
}

export interface BenchmarkProblemInfo {
  id: string;
  title: string;
  time_limit_ms: number;
  memory_limit_mb: number;
  input_mode: string;
}

export interface BenchmarkRawResult {
  schema_version: number;
  timestamp: string;
  host: {
    os: string;
    release: string;
    arch: string;
    cpu: string;
    platform?: string;
    runtime: string;
  };
  config: {
    runs: number;
    strict_compare: boolean;
    cooldown_ms: number;
    compile_timeout_ms: number;
  };
  problems: BenchmarkProblemInfo[];
  environments: EnvironmentResult[];
}

function formatNum(val: number | null | undefined, digits = 0): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "-";
  return digits > 0 ? val.toFixed(digits) : String(Math.round(val));
}

function formatMiB(kb: number | null | undefined): string {
  if (kb === null || kb === undefined || Number.isNaN(kb) || kb <= 0) return "-";
  return (kb / 1024).toFixed(1);
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function generateReport(raw: BenchmarkRawResult): string {
  const lines: string[] = [];
  const totalProblems = raw.problems.length;
  const baselineId = "baseline-node22-tsc59";
  const baselineEnv = raw.environments.find((e) => e.env_id === baselineId);

  lines.push(`# TypeScript AtCoder Benchmark Report`);
  lines.push("");
  lines.push(`## Run Metadata`);
  lines.push("");
  lines.push(`- **Timestamp**: \`${raw.timestamp}\``);
  lines.push(`- **Host**: \`${raw.host.os} ${raw.host.release} (${raw.host.arch})\` — ${raw.host.cpu}`);
  if (raw.host.platform) {
    lines.push(`- **Docker Platform**: \`${raw.host.platform}\``);
  }
  lines.push(`- **Runner**: \`${raw.host.runtime}\``);
  lines.push(`- **Runs per problem**: \`${raw.config.runs}\``);
  lines.push(`- **Strict output compare**: \`${raw.config.strict_compare}\``);
  lines.push(`- **Cooldown**: \`${raw.config.cooldown_ms} ms\``);
  lines.push(`- **Compile timeout**: \`${raw.config.compile_timeout_ms} ms\``);
  lines.push("");

  // Compute baseline total median run ms for AC problems
  const baselineAcTotals = new Map<string, number>();
  if (baselineEnv && baselineEnv.build_ok) {
    for (const p of raw.problems) {
      const res = baselineEnv.problems[p.id];
      if (res && res.status === "AC" && res.median_ms !== null) {
        baselineAcTotals.set(p.id, res.median_ms);
      }
    }
  }

  lines.push(`## Overall Summary`);
  lines.push("");
  lines.push(
    `| Environment | Category | Compatibility | Avg Compile (ms) | Total Median Run (ms) | Max Peak RSS (MiB) | Ratio vs \`${baselineId}\` |`
  );
  lines.push(`| :--- | :--- | :---: | :---: | :---: | :---: | :---: |`);

  let hasPartialRatio = false;

  for (const env of raw.environments) {
    if (!env.build_ok) {
      lines.push(
        `| \`${escapeMdCell(env.env_id)}\` | ${escapeMdCell(env.category)} | \`BUILD_ERR\` (0/${totalProblems}) | - | - | - | - |`
      );
      continue;
    }

    let acCount = 0;
    let compileSum = 0;
    let compileCount = 0;
    let totalMedianRun = 0;
    let hasRunMedian = false;
    let maxPeakRssKb = 0;

    let commonBaseSum = 0;
    let commonEnvSum = 0;
    let commonCount = 0;

    for (const p of raw.problems) {
      const res = env.problems[p.id];
      if (!res) continue;

      if (res.status !== "BUILD_ERR") {
        compileSum += res.compile_ms;
        compileCount++;
      }
      if (res.peak_rss_kb !== null && res.peak_rss_kb > maxPeakRssKb) {
        maxPeakRssKb = res.peak_rss_kb;
      }
      if (res.status === "AC") {
        acCount++;
        if (res.median_ms !== null) {
          totalMedianRun += res.median_ms;
          hasRunMedian = true;
          const baseMs = baselineAcTotals.get(p.id);
          if (baseMs !== undefined) {
            commonBaseSum += baseMs;
            commonEnvSum += res.median_ms;
            commonCount++;
          }
        }
      }
    }

    const compatStr = `${acCount}/${totalProblems}`;
    const avgCompileStr = compileCount > 0 ? formatNum(compileSum / compileCount) : "-";
    const totalRunStr =
      acCount === totalProblems && hasRunMedian
        ? formatNum(totalMedianRun)
        : hasRunMedian
          ? `${formatNum(totalMedianRun)} (${acCount}/${totalProblems} AC)`
          : "-";
    const maxRssStr = formatMiB(maxPeakRssKb);

    let ratioStr = "-";
    if (env.env_id === baselineId && acCount > 0) {
      ratioStr = "1.00x";
    } else if (commonCount > 0 && commonBaseSum > 0) {
      const ratio = commonEnvSum / commonBaseSum;
      if (commonCount === totalProblems) {
        ratioStr = `${ratio.toFixed(2)}x`;
      } else {
        ratioStr = `${ratio.toFixed(2)}x*`;
        hasPartialRatio = true;
      }
    }

    lines.push(
      `| \`${escapeMdCell(env.env_id)}\` | ${escapeMdCell(env.category)} | ${compatStr} | ${avgCompileStr} | ${totalRunStr} | ${maxRssStr} | ${ratioStr} |`
    );
  }
  if (hasPartialRatio) {
    lines.push("");
    lines.push(
      `> \\* Partial compatibility: ratio is computed over the subset of problems where both this environment and \`${baselineId}\` achieved \`AC\`.`
    );
  }
  lines.push("");

  // Per-problem tables
  lines.push(`## Per-Problem Details`);
  lines.push("");

  for (const p of raw.problems) {
    lines.push(`### \`${p.id}\` — ${p.title}`);
    lines.push("");
    lines.push(`- Limits: \`${p.time_limit_ms} ms\` / \`${p.memory_limit_mb} MiB\` (input: \`${p.input_mode}\`)`);
    lines.push("");
    lines.push(`| Environment | Status | Median (ms) | Min (ms) | Max (ms) | Peak RSS (MiB) | Compile (ms) |`);
    lines.push(`| :--- | :---: | :---: | :---: | :---: | :---: | :---: |`);

    for (const env of raw.environments) {
      const res = env.problems[p.id];
      if (!env.build_ok || !res) {
        lines.push(`| \`${escapeMdCell(env.env_id)}\` | \`BUILD_ERR\` | - | - | - | - | - |`);
        continue;
      }
      lines.push(
        `| \`${escapeMdCell(env.env_id)}\` | \`${res.status}\` | ${formatNum(res.median_ms)} | ${formatNum(res.min_ms)} | ${formatNum(res.max_ms)} | ${formatMiB(res.peak_rss_kb)} | ${formatNum(res.compile_ms)} |`
      );
    }
    lines.push("");
  }

  // Failures & Notes
  const failures: string[] = [];
  for (const env of raw.environments) {
    if (!env.build_ok) {
      failures.push(`- **\`${env.env_id}\`** (\`BUILD_ERR\`)`);
      if (env.build_error) {
        failures.push("");
        failures.push("  ```text");
        failures.push(
          env.build_error
            .trim()
            .split("\n")
            .slice(-20)
            .map((l) => `  ${l}`)
            .join("\n")
        );
        failures.push("  ```");
      }
      continue;
    }

    for (const p of raw.problems) {
      const res = env.problems[p.id];
      if (!res || res.status === "AC") continue;
      const errDetail =
        res.detail ??
        res.compile_stderr_tail ??
        res.runs.find((r) => r.status !== "AC")?.stderr_tail ??
        res.runs.find((r) => r.status !== "AC")?.detail ??
        "";
      failures.push(`- **\`${env.env_id}\` / \`${p.id}\`** (\`${res.status}\`)`);
      if (errDetail.trim()) {
        failures.push("");
        failures.push("  ```text");
        failures.push(
          errDetail
            .trim()
            .split("\n")
            .slice(-15)
            .map((l) => `  ${l}`)
            .join("\n")
        );
        failures.push("  ```");
      }
    }
  }

  if (failures.length > 0) {
    lines.push(`## Failures & Notes`);
    lines.push("");
    lines.push(...failures);
    lines.push("");
  }

  return lines.join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error("Usage: bun run report <path/to/raw.json>");
    process.exit(1);
  }

  const rawPath = path.resolve(args[0]);
  if (!fs.existsSync(rawPath)) {
    console.error(`File not found: ${rawPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(rawPath, "utf8")) as BenchmarkRawResult;
  const markdown = generateReport(raw);
  const reportPath = path.join(path.dirname(rawPath), "report.md");
  fs.writeFileSync(reportPath, markdown, "utf8");
  console.log(`Generated report: ${reportPath}`);
  console.log("");
  // Print overall summary section to stdout
  const summaryStart = markdown.indexOf("## Overall Summary");
  const detailsStart = markdown.indexOf("## Per-Problem Details");
  if (summaryStart !== -1 && detailsStart !== -1) {
    console.log(markdown.slice(summaryStart, detailsStart).trim());
  }
}

const isMain =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main();
}
