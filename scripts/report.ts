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
  killed?: boolean;
  output_matched?: boolean | null;
  stderr_tail?: string;
  detail?: string;
}

export interface ProblemResult {
  problem_id: string;
  status: JudgeStatus;
  compile_ms: number;
  compile_peak_rss_kb: number;
  compile_stderr_tail?: string;
  hard_timeout_ms?: number;
  killed?: boolean;
  output_matched?: boolean | null;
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
    hard_timeout_ms?: number;
  };
  problems: BenchmarkProblemInfo[];
  environments: EnvironmentResult[];
}

interface SubsetStats {
  envId: string;
  category: string;
  buildOk: boolean;
  acCount: number;
  totalProblems: number;
  avgCompileMs: number | null;
  totalMedianRunMs: number | null;
  maxPeakRssKb: number;
  ratio: number | null;
  isPartialRatio: boolean;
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

function buildBaselineAcMap(
  baselineEnv: EnvironmentResult | undefined,
  problems: BenchmarkProblemInfo[]
): Map<string, number> {
  const map = new Map<string, number>();
  if (!baselineEnv || !baselineEnv.build_ok) return map;
  for (const p of problems) {
    const res = baselineEnv.problems[p.id];
    if (res && res.status === "AC" && res.median_ms !== null) {
      map.set(p.id, res.median_ms);
    }
  }
  return map;
}

function computeSubsetStats(
  env: EnvironmentResult,
  problems: BenchmarkProblemInfo[],
  baselineAcMap: Map<string, number>,
  baselineId: string
): SubsetStats {
  const totalProblems = problems.length;
  if (!env.build_ok) {
    return {
      envId: env.env_id,
      category: env.category,
      buildOk: false,
      acCount: 0,
      totalProblems,
      avgCompileMs: null,
      totalMedianRunMs: null,
      maxPeakRssKb: 0,
      ratio: null,
      isPartialRatio: false,
    };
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

  for (const p of problems) {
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
        const baseMs = baselineAcMap.get(p.id);
        if (baseMs !== undefined) {
          commonBaseSum += baseMs;
          commonEnvSum += res.median_ms;
          commonCount++;
        }
      }
    }
  }

  let ratio: number | null = null;
  let isPartialRatio = false;
  if (env.env_id === baselineId && acCount > 0) {
    ratio = 1.0;
  } else if (commonCount > 0 && commonBaseSum > 0) {
    ratio = commonEnvSum / commonBaseSum;
    isPartialRatio = commonCount < totalProblems;
  }

  return {
    envId: env.env_id,
    category: env.category,
    buildOk: true,
    acCount,
    totalProblems,
    avgCompileMs: compileCount > 0 ? compileSum / compileCount : null,
    totalMedianRunMs: hasRunMedian ? totalMedianRun : null,
    maxPeakRssKb,
    ratio,
    isPartialRatio,
  };
}

function renderSummaryTable(
  statsList: SubsetStats[],
  baselineId: string
): { lines: string[]; hasPartialRatio: boolean } {
  const lines: string[] = [];
  let hasPartialRatio = false;

  lines.push(
    `| Environment | Category | Compatibility | Avg Compile (ms) | Total Median Run (ms) | Max Peak RSS (MiB) | Ratio vs \`${baselineId}\` |`
  );
  lines.push(`| :--- | :--- | :---: | :---: | :---: | :---: | :---: |`);

  for (const s of statsList) {
    if (!s.buildOk) {
      lines.push(
        `| \`${escapeMdCell(s.envId)}\` | ${escapeMdCell(s.category)} | \`BUILD_ERR\` (0/${s.totalProblems}) | - | - | - | - |`
      );
      continue;
    }

    const compatStr = `${s.acCount}/${s.totalProblems}`;
    const avgCompileStr = formatNum(s.avgCompileMs);
    const totalRunStr =
      s.acCount === s.totalProblems && s.totalMedianRunMs !== null
        ? formatNum(s.totalMedianRunMs)
        : s.totalMedianRunMs !== null
          ? `${formatNum(s.totalMedianRunMs)} (${s.acCount}/${s.totalProblems} AC)`
          : "-";
    const maxRssStr = formatMiB(s.maxPeakRssKb);

    let ratioStr = "-";
    if (s.ratio !== null) {
      if (s.isPartialRatio) {
        ratioStr = `${s.ratio.toFixed(2)}x*`;
        hasPartialRatio = true;
      } else {
        ratioStr = `${s.ratio.toFixed(2)}x`;
      }
    }

    lines.push(
      `| \`${escapeMdCell(s.envId)}\` | ${escapeMdCell(s.category)} | ${compatStr} | ${avgCompileStr} | ${totalRunStr} | ${maxRssStr} | ${ratioStr} |`
    );
  }

  return { lines, hasPartialRatio };
}

function extractRootCause(status: JudgeStatus, rawText: string): string {
  const text = rawText.trim();
  if (!text) return status;

  const patterns: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
    [/Maximum call stack size exceeded/i, () => "Stack overflow (`Maximum call stack size exceeded`)"],
    [/ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING/, () => "`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`"],
    [/ERR_MODULE_NOT_FOUND/, () => "`ERR_MODULE_NOT_FOUND`"],
    [/Cannot find module ['"]([^'"]+)['"]/, (m) => `Cannot find module \`${m[1]}\``],
    [/Cannot find name ['"]([^'"]+)['"]/, (m) => `Cannot find name \`${m[1]}\``],
    [/error (TS\d+):\s*([^\r\n]+)/, (m) => `\`${m[1]}\`: ${m[2].slice(0, 60)}`],
    [/\b(SC\d{4})\b[:\s]*([^\r\n]*)/, (m) => `\`${m[1]}\`: ${m[2].slice(0, 60)}`],
    [/OOM killed[^\r\n]*/i, (m) => m[0]],
    [/Wall time \d+ ms > limit \d+ ms/, (m) => m[0]],
    [/Output mismatch \([^\)]+\)/, (m) => m[0]],
    [/SyntaxError:\s*([^\r\n]+)/, (m) => `SyntaxError: ${m[1].slice(0, 60)}`],
    [/ReferenceError:\s*([^\r\n]+)/, (m) => `ReferenceError: ${m[1].slice(0, 60)}`],
    [/TypeError:\s*([^\r\n]+)/, (m) => `TypeError: ${m[1].slice(0, 60)}`],
  ];

  for (const [re, fmt] of patterns) {
    const match = text.match(re);
    if (match) {
      return fmt(match);
    }
  }

  const meaningfulLine =
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith("Compile failed") && !l.startsWith("Non-zero exit")) ??
    text.split(/\r?\n/)[0] ??
    status;

  return meaningfulLine.length > 80 ? `${meaningfulLine.slice(0, 77)}...` : meaningfulLine;
}

export function generateReport(raw: BenchmarkRawResult): string {
  const lines: string[] = [];
  const totalProblems = raw.problems.length;
  const baselineId = "baseline-node22-tsc59";
  const baselineEnv = raw.environments.find((e) => e.env_id === baselineId);
  const realProblems = raw.problems.filter((p) => !p.id.startsWith("sample-"));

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
  if (raw.config.hard_timeout_ms !== undefined) {
    lines.push(`- **Hard timeout (run)**: \`${raw.config.hard_timeout_ms} ms\``);
  }
  lines.push("");

  const allBaselineAcMap = buildBaselineAcMap(baselineEnv, raw.problems);
  const allStats = raw.environments.map((env) =>
    computeSubsetStats(env, raw.problems, allBaselineAcMap, baselineId)
  );

  lines.push(`## Overall Summary`);
  lines.push("");
  const overallTable = renderSummaryTable(allStats, baselineId);
  lines.push(...overallTable.lines);
  if (overallTable.hasPartialRatio) {
    lines.push("");
    lines.push(
      `> \\* Partial compatibility: ratio is computed over the subset of problems where both this environment and \`${baselineId}\` achieved \`AC\`.`
    );
  }
  lines.push("");

  // Heavy / Real Problems Summary
  const realBaselineAcMap = buildBaselineAcMap(baselineEnv, realProblems);
  const realStatsMap = new Map<string, SubsetStats>();
  if (realProblems.length > 0) {
    const realStats = raw.environments.map((env) => {
      const s = computeSubsetStats(env, realProblems, realBaselineAcMap, baselineId);
      realStatsMap.set(env.env_id, s);
      return s;
    });
    const realIdsLabel = realProblems.map((p) => `\`${p.id}\``).join(", ");
    lines.push(`## Heavy / Real Problems Summary (${realIdsLabel})`);
    lines.push("");
    const realTable = renderSummaryTable(realStats, baselineId);
    lines.push(...realTable.lines);
    if (realTable.hasPartialRatio) {
      lines.push("");
      lines.push(
        `> \\* Partial compatibility: ratio is computed over the subset of real problems where both this environment and \`${baselineId}\` achieved \`AC\`.`
      );
    }
    lines.push("");

    // Heavy / Real Problems Speedup Comparison (incl. completed TLE runs)
    const isCompletedValid = (res: ProblemResult | undefined): boolean => {
      if (!res || res.median_ms === null) return false;
      if (res.status === "AC") return true;
      if (res.status === "TLE" && res.killed !== true && res.output_matched !== false) return true;
      return false;
    };

    const baseCompletedMap = new Map<string, number>();
    if (baselineEnv && baselineEnv.build_ok) {
      for (const p of realProblems) {
        const res = baselineEnv.problems[p.id];
        if (isCompletedValid(res) && res.median_ms !== null) {
          baseCompletedMap.set(p.id, res.median_ms);
        }
      }
    }

    interface SpeedupRow {
      envId: string;
      acCount: number;
      tleValidCount: number;
      totalReal: number;
      commonCount: number;
      envCommonSum: number;
      baseCommonSum: number;
      speedup: number | null;
    }

    const speedupRows: SpeedupRow[] = [];
    for (const env of raw.environments) {
      if (!env.build_ok) continue;
      let acCount = 0;
      let tleValidCount = 0;
      let envCommonSum = 0;
      let baseCommonSum = 0;
      let commonCount = 0;
      let allCompletedSum = 0;
      let allCompletedCount = 0;

      for (const p of realProblems) {
        const res = env.problems[p.id];
        if (!isCompletedValid(res) || res?.median_ms === null || res?.median_ms === undefined) continue;
        if (res.status === "AC") acCount++;
        else tleValidCount++;
        allCompletedSum += res.median_ms;
        allCompletedCount++;

        const baseMs = baseCompletedMap.get(p.id);
        if (baseMs !== undefined) {
          envCommonSum += res.median_ms;
          baseCommonSum += baseMs;
          commonCount++;
        }
      }

      if (allCompletedCount === 0) continue;
      const speedup =
        env.env_id === baselineId
          ? 1.0
          : commonCount > 0 && envCommonSum > 0
            ? baseCommonSum / envCommonSum
            : null;
      speedupRows.push({
        envId: env.env_id,
        acCount,
        tleValidCount,
        totalReal: realProblems.length,
        commonCount,
        envCommonSum: commonCount > 0 ? envCommonSum : allCompletedSum,
        baseCommonSum,
        speedup,
      });
    }

    if (speedupRows.length > 0) {
      speedupRows.sort((a, b) => {
        if (b.commonCount !== a.commonCount) return b.commonCount - a.commonCount;
        return (b.speedup ?? -1) - (a.speedup ?? -1);
      });
      lines.push(`### Heavy / Real Problems Speedup Comparison (incl. completed TLE runs)`);
      lines.push("");
      lines.push(
        `| Environment | Completed (AC / TLE✓) | Common Total Wall (ms) | Speedup vs \`${baselineId}\` |`
      );
      lines.push(`| :--- | :---: | :---: | :---: |`);
      for (const row of speedupRows) {
        const compLabel = `${row.acCount + row.tleValidCount}/${row.totalReal} (${row.acCount} AC, ${row.tleValidCount} TLE✓)`;
        const speedupStr =
          row.speedup !== null
            ? row.envId === baselineId
              ? "1.00x (baseline)"
              : `${row.speedup.toFixed(2)}x faster${row.commonCount < baseCompletedMap.size ? "*" : ""}`
            : "-";
        lines.push(
          `| \`${escapeMdCell(row.envId)}\` | ${compLabel} | ${formatNum(row.envCommonSum)} | ${speedupStr} |`
        );
      }
      lines.push("");
    }
  }

  // Separated Rankings: WJ (Compile Time) & TLE (Run Time)
  lines.push(`## Speed Rankings`);
  lines.push("");

  const compileRanked = allStats
    .filter((s) => s.buildOk && s.avgCompileMs !== null)
    .sort((a, b) => (a.avgCompileMs ?? Infinity) - (b.avgCompileMs ?? Infinity));

  if (compileRanked.length > 0) {
    lines.push(`### Compile Time Ranking (WJ Reduction)`);
    lines.push("");
    lines.push(`| Rank | Environment | Category | Avg Compile (ms) | Compatibility |`);
    lines.push(`| :---: | :--- | :--- | :---: | :---: |`);
    compileRanked.forEach((s, idx) => {
      const note = s.avgCompileMs === 0 ? "0 (direct)" : formatNum(s.avgCompileMs);
      lines.push(
        `| ${idx + 1} | \`${escapeMdCell(s.envId)}\` | ${escapeMdCell(s.category)} | ${note} | ${s.acCount}/${s.totalProblems} |`
      );
    });
    lines.push("");
  }

  const execRanked = allStats
    .filter((s) => s.buildOk && s.totalMedianRunMs !== null && s.acCount > 0)
    .sort((a, b) => {
      const aFull = a.acCount === a.totalProblems ? 0 : 1;
      const bFull = b.acCount === b.totalProblems ? 0 : 1;
      if (aFull !== bFull) return aFull - bFull;
      if (b.acCount !== a.acCount) return b.acCount - a.acCount;
      return (a.totalMedianRunMs ?? Infinity) - (b.totalMedianRunMs ?? Infinity);
    });

  if (execRanked.length > 0) {
    lines.push(`### Execution Time Ranking (TLE Avoidance)`);
    lines.push("");
    if (realProblems.length > 0) {
      lines.push(
        `| Rank | Environment | Compatibility | Total Median Run (ms) | Ratio | Real Problems Median (ms) | Real Ratio |`
      );
      lines.push(`| :---: | :--- | :---: | :---: | :---: | :---: | :---: |`);
    } else {
      lines.push(`| Rank | Environment | Compatibility | Total Median Run (ms) | Ratio |`);
      lines.push(`| :---: | :--- | :---: | :---: | :---: |`);
    }

    execRanked.forEach((s, idx) => {
      const totalRunStr =
        s.acCount === s.totalProblems
          ? formatNum(s.totalMedianRunMs)
          : `${formatNum(s.totalMedianRunMs)} (${s.acCount}/${s.totalProblems} AC)`;
      const ratioStr =
        s.ratio !== null ? `${s.ratio.toFixed(2)}x${s.isPartialRatio ? "*" : ""}` : "-";

      if (realProblems.length > 0) {
        const rs = realStatsMap.get(s.envId);
        const realRunStr =
          rs && rs.totalMedianRunMs !== null
            ? rs.acCount === rs.totalProblems
              ? formatNum(rs.totalMedianRunMs)
              : `${formatNum(rs.totalMedianRunMs)} (${rs.acCount}/${rs.totalProblems} AC)`
            : "-";
        const realRatioStr =
          rs && rs.ratio !== null ? `${rs.ratio.toFixed(2)}x${rs.isPartialRatio ? "*" : ""}` : "-";
        lines.push(
          `| ${idx + 1} | \`${escapeMdCell(s.envId)}\` | ${s.acCount}/${s.totalProblems} | ${totalRunStr} | ${ratioStr} | ${realRunStr} | ${realRatioStr} |`
        );
      } else {
        lines.push(
          `| ${idx + 1} | \`${escapeMdCell(s.envId)}\` | ${s.acCount}/${s.totalProblems} | ${totalRunStr} | ${ratioStr} |`
        );
      }
    });
    lines.push("");
  }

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

      let statusLabel = `\`${res.status}\``;
      if (res.status === "TLE" && res.killed !== true) {
        if (res.output_matched === true) statusLabel = "`TLE (✓)`";
        else if (res.output_matched === false) statusLabel = "`TLE (WA)`";
      }

      const hardTimeoutMs = res.hard_timeout_ms ?? raw.config.hard_timeout_ms ?? 30000;
      const isKilledTle = res.status === "TLE" && res.killed === true;
      const medianCell = isKilledTle ? `>${hardTimeoutMs} (killed)` : formatNum(res.median_ms);
      const minCell = isKilledTle ? "-" : formatNum(res.min_ms);
      const maxCell = isKilledTle ? "-" : formatNum(res.max_ms);

      lines.push(
        `| \`${escapeMdCell(env.env_id)}\` | ${statusLabel} | ${medianCell} | ${minCell} | ${maxCell} | ${formatMiB(res.peak_rss_kb)} | ${formatNum(res.compile_ms)} |`
      );
    }
    lines.push("");
  }

  // Failures & Notes with structured root-cause summary
  const failureSummaryRows: string[] = [];
  const failureLogs: string[] = [];

  for (const env of raw.environments) {
    if (!env.build_ok) {
      const errText = env.build_error ?? "";
      const rootCause = extractRootCause("BUILD_ERR", errText);
      failureSummaryRows.push(
        `| \`${escapeMdCell(env.env_id)}\` | (all) | \`BUILD_ERR\` | ${escapeMdCell(rootCause)} |`
      );
      failureLogs.push(`- **\`${env.env_id}\`** (\`BUILD_ERR\`)`);
      if (errText.trim()) {
        failureLogs.push("");
        failureLogs.push("  ```text");
        failureLogs.push(
          errText
            .trim()
            .split("\n")
            .slice(-20)
            .map((l) => `  ${l}`)
            .join("\n")
        );
        failureLogs.push("  ```");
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
      const combinedText = `${errDetail}\n${res.runs.find((r) => r.status !== "AC")?.stderr_tail ?? ""}`;
      const rootCause = extractRootCause(res.status, combinedText);
      failureSummaryRows.push(
        `| \`${escapeMdCell(env.env_id)}\` | \`${escapeMdCell(p.id)}\` | \`${res.status}\` | ${escapeMdCell(rootCause)} |`
      );
      failureLogs.push(`- **\`${env.env_id}\` / \`${p.id}\`** (\`${res.status}\`)`);
      if (errDetail.trim()) {
        failureLogs.push("");
        failureLogs.push("  ```text");
        failureLogs.push(
          errDetail
            .trim()
            .split("\n")
            .slice(-15)
            .map((l) => `  ${l}`)
            .join("\n")
        );
        failureLogs.push("  ```");
      }
    }
  }

  if (failureSummaryRows.length > 0) {
    lines.push(`## Failures & Notes`);
    lines.push("");
    lines.push(`### Failure Root-Cause Summary`);
    lines.push("");
    lines.push(`| Environment | Problem | Status | Root Cause |`);
    lines.push(`| :--- | :--- | :---: | :--- |`);
    lines.push(...failureSummaryRows);
    lines.push("");
    lines.push(`### Detailed Failure Logs`);
    lines.push("");
    lines.push(...failureLogs);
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
