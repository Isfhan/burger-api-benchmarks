import type { ReportMeta } from '../src/types';
import type { BattleOutcome, BattleResult } from './runner';
import type { FrameworkVersions } from './versions';
import { renderComparisonRows } from './comparison';
import { compareRuns, fastestGroup, mean, overallRuns, scenarioRuns } from './stats';
import {
  CONTESTANT_ORDER,
  CONTESTANT_LABEL,
  CONTESTANT_VALIDATOR,
  type BuildMode,
  type ContestantName,
} from './types';

/** Aggregated metrics for one scenario/contestant cell across all runs. */
interface Cell {
  failed: boolean;
  measured: number;
  reqPerSecMean: number;
  reqPerSecMin: number;
  reqPerSecMax: number;
  p99Mean: number;
  startupMean: number;
  rssMeanBytes: number;
}

interface ScenarioRow {
  id: string;
  cells: Map<ContestantName, Cell>;
}

function fmtInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function fmtReqPerSec(cell: Cell, runs: number): string {
  if (cell.failed) return 'FAIL';
  const base = `${fmtInt(cell.reqPerSecMean)} req/s`;
  if (runs > 1 && cell.reqPerSecMin !== cell.reqPerSecMax) {
    return `${base} (${fmtInt(cell.reqPerSecMin)}–${fmtInt(cell.reqPerSecMax)})`;
  }
  return base;
}

function buildRows(results: BattleResult[]): ScenarioRow[] {
  const order: string[] = [];
  const byScenario = new Map<string, Map<ContestantName, BattleResult[]>>();
  for (const result of results) {
    let map = byScenario.get(result.scenarioId);
    if (!map) {
      map = new Map();
      byScenario.set(result.scenarioId, map);
      order.push(result.scenarioId);
    }
    const list = map.get(result.contestant) ?? [];
    list.push(result);
    map.set(result.contestant, list);
  }

  return order.map((id) => {
    const map = byScenario.get(id)!;
    const cells = new Map<ContestantName, Cell>();
    for (const contestant of CONTESTANT_ORDER) {
      const list = map.get(contestant);
      if (!list) continue;
      const failures = list.filter((r) => r.failed);
      const measured = list.filter((r) => !r.failed && r.metrics);
      const reqPerSec = measured.map((r) => r.metrics!.requestsPerSec);
      const p99 = measured.map((r) => r.metrics!.p99Ms);
      const startup = measured
        .map((r) => r.startupMs)
        .filter((value): value is number => value !== undefined);
      const rss = measured
        .map((r) => r.rssBytes)
        .filter((value): value is number => value !== undefined);

      cells.set(contestant, {
        failed: failures.length > 0 || measured.length === 0,
        measured: measured.length,
        reqPerSecMean: mean(reqPerSec),
        reqPerSecMin: reqPerSec.length ? Math.min(...reqPerSec) : 0,
        reqPerSecMax: reqPerSec.length ? Math.max(...reqPerSec) : 0,
        p99Mean: mean(p99),
        startupMean: mean(startup),
        rssMeanBytes: mean(rss),
      });
    }
    return { id, cells };
  });
}

/** The fastest contestant, or all of them when the runs cannot separate them. */
function fmtFastest(results: BattleResult[], scenarioId: string, runs: number): string {
  if (runs < 2) return 'needs more runs';
  const group = fastestGroup(scenarioRuns(results, scenarioId));
  if (group.length === 0) return '—';
  const names = group.map((c) => CONTESTANT_LABEL[c]).join(', ');
  return group.length > 1 ? `tie: ${names}` : names;
}

function renderTable(header: string[], rows: string[][]): string {
  return [header.join(' | '), header.map(() => '---').join(' | '), ...rows.map((r) => r.join(' | '))].join(
    '\n',
  );
}

function buildThroughputTable(results: BattleResult[], rows: ScenarioRow[], runs: number): string {
  const header = [
    'Scenario',
    ...CONTESTANT_ORDER.map((c) => CONTESTANT_LABEL[c]),
    'Fastest',
  ];
  const body = rows.map((row) => [
    row.id,
    ...CONTESTANT_ORDER.map((c) => {
      const cell = row.cells.get(c);
      return cell ? fmtReqPerSec(cell, runs) : '—';
    }),
    fmtFastest(results, row.id, runs),
  ]);
  return renderTable(header, body);
}

function buildP99Table(rows: ScenarioRow[]): string {
  const header = ['Scenario', ...CONTESTANT_ORDER.map((c) => CONTESTANT_LABEL[c])];
  const body = rows.map((row) => [
    row.id,
    ...CONTESTANT_ORDER.map((c) => {
      const cell = row.cells.get(c);
      if (!cell) return '—';
      return cell.failed ? 'FAIL' : `${cell.p99Mean.toFixed(2)} ms`;
    }),
  ]);
  return renderTable(header, body);
}

function buildStartupTable(rows: ScenarioRow[]): string {
  const header = ['Scenario', ...CONTESTANT_ORDER.map((c) => CONTESTANT_LABEL[c])];
  const body = rows.map((row) => [
    row.id,
    ...CONTESTANT_ORDER.map((c) => {
      const cell = row.cells.get(c);
      if (!cell) return '—';
      return cell.failed
        ? 'FAIL'
        : cell.startupMean > 0
          ? `${cell.startupMean.toFixed(0)} ms`
          : '—';
    }),
  ]);
  return renderTable(header, body);
}

function buildMemoryTable(rows: ScenarioRow[]): string {
  const header = ['Scenario', ...CONTESTANT_ORDER.map((c) => CONTESTANT_LABEL[c])];
  const body = rows.map((row) => [
    row.id,
    ...CONTESTANT_ORDER.map((c) => {
      const cell = row.cells.get(c);
      if (!cell) return '—';
      if (cell.failed) return 'FAIL';
      return cell.rssMeanBytes > 0 ? `${(cell.rssMeanBytes / 1024 / 1024).toFixed(1)} MB` : '—';
    }),
  ]);
  return renderTable(header, body);
}

function buildOverallAverage(results: BattleResult[]): string {
  const { values, scenarios } = overallRuns(results);
  if (scenarios.length === 0) return 'No scenario passed for every contestant.';
  const group = fastestGroup(values);
  const fastest = group[0] && values.get(group[0])!;
  const rows = [...values]
    .sort((a, b) => mean(b[1]) - mean(a[1]))
    .map(([name, runs]) => {
      let versus = '—';
      if (fastest && runs !== fastest) {
        const { diff, margin } = compareRuns(runs, fastest);
        const range = Number.isFinite(margin) ? ` ± ${margin.toFixed(1)}` : '';
        versus = `${diff > 0 ? '+' : ''}${diff.toFixed(1)}%${range}`;
      }
      return [CONTESTANT_LABEL[name], `${fmtInt(mean(runs))} req/s`, versus];
    });
  return renderTable(['Contestant', 'Average', 'vs fastest framework'], rows);
}

function buildDroppedSection(results: BattleResult[]): string {
  const rows = results.filter((r) => (r.metrics?.dropped ?? 0) > 0);
  if (rows.length === 0) return 'None. Every request got a response.';
  return renderTable(
    ['Scenario', 'Contestant', 'Run', 'Dropped', 'Answered'],
    rows.map((r) => [
      r.scenarioId,
      CONTESTANT_LABEL[r.contestant] + (r.build === 'aot' ? ' (compiled)' : ''),
      String(r.run + 1),
      fmtInt(r.metrics!.dropped!),
      fmtInt(r.metrics!.totalRequests),
    ]),
  );
}

function buildFailuresSection(results: BattleResult[]): string {
  const lines = results
    .filter((r) => r.failed)
    .map(
      (r) =>
        `- ${r.scenarioId} · ${CONTESTANT_LABEL[r.contestant]}${r.build === 'aot' ? ' (compiled)' : ''}: run ${r.run + 1}: ${r.reason ?? 'failed'}`,
    );
  return lines.length ? lines.join('\n') : 'None. Every contestant passed.';
}

/** The four metric tables and the overall average for one build mode. */
function renderTables(results: BattleResult[], runs: number): string {
  const rows = buildRows(results);
  return `## Throughput (requests/sec, higher is better)

${buildThroughputTable(results, rows, runs)}

## Latency p99 (ms, lower is better)

${buildP99Table(rows)}

## Startup (ms, spawn to ready, lower is better)

${buildStartupTable(rows)}

## Memory after load (MB, RSS, lower is better)

${buildMemoryTable(rows)}

## Overall average (scenarios every contestant passed)

${buildOverallAverage(results)}`;
}

/**
 * Each framework run normally and compiled, averaged over the scenarios that
 * passed in both.
 */
export function renderBuildComparison(results: BattleResult[]): string {
  const rows = {
    jit: buildRows(results.filter((r) => r.build === 'jit')),
    aot: buildRows(results.filter((r) => r.build === 'aot')),
  };
  const cell = (build: BuildMode, id: string, c: ContestantName) => {
    const found = rows[build].find((row) => row.id === id)?.cells.get(c);
    return found && !found.failed ? found : undefined;
  };
  const metric = (pick: (cell: Cell) => number) =>
    (build: BuildMode, id: string, c: ContestantName) => {
      const found = cell(build, id, c);
      return found && pick(found);
    };
  const ids = rows.jit.map((row) => row.id);
  const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(0);
  return [
    `**Requests per second** (higher is better)\n\n${renderComparisonRows(ids, metric((x) => x.reqPerSecMean), fmtInt)}`,
    `**Startup in ms** (lower is better)\n\n${renderComparisonRows(ids, metric((x) => x.startupMean), fmtInt)}`,
    `**Memory after load in MB** (lower is better)\n\n${renderComparisonRows(ids, metric((x) => x.rssMeanBytes), megabytes)}`,
  ].join('\n\n');
}

/** Renders the battle report (throughput, p99, startup, memory) as Markdown. */
export function renderBattleReport(
  meta: ReportMeta,
  outcome: BattleOutcome,
  versions: FrameworkVersions,
): string {
  const compared = outcome.results.some((r) => r.build === 'aot');
  const jit = outcome.results.filter((r) => r.build === 'jit');
  const sections = compared
    ? `## Normal vs compiled

${renderBuildComparison(outcome.results)}

# Normal (\`bun file.ts\`)

${renderTables(jit, outcome.runs)}

# Compiled (\`bun compile\`)

${renderTables(outcome.results.filter((r) => r.build === 'aot'), outcome.runs)}`
    : renderTables(jit, outcome.runs);
  const runsLabel = outcome.runs === 1 ? '1 run' : `${outcome.runs} runs`;

  return `# BurgerAPI Battle — Framework Comparison

_Generated ${meta.date} · profile \`${meta.profile}\` · ${runsLabel} · seed ${outcome.seed} · Bun ${meta.bunVersion}_

**Environment:** ${meta.os}/${meta.arch} · ${meta.cpu} (${meta.cores} cores) · ${meta.memory}
**Frameworks:** BurgerAPI ${meta.burgerApiVersion} (${meta.burgerApiCommit}, ${meta.burgerApiDirty ? 'dirty' : 'clean'}) · Elysia 2 ${versions.elysia2} · Hono 5 ${versions.hono5} · Hyper ${versions.hyper}
**Validators:** ${CONTESTANT_ORDER.map((c) => `${CONTESTANT_LABEL[c]} — ${CONTESTANT_VALIDATOR[c]}`).join('; ')}
**Correctness gate:** each contestant was probed once before warm-up and had to return the expected response. During the load, any wrong status, or more than 0.1% dropped requests, also shows as \`FAIL\`.
**Runtime note:** all frameworks were run on Bun.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed ${outcome.seed}); each cell is the mean of ${runsLabel}
with the req/s min–max spread shown in parentheses.
${outcome.pin ? `**CPU pinning:** ${outcome.pin} (logical CPUs).\n` : ''}
${sections}

## Dropped requests

${buildDroppedSection(outcome.results)}

## Failed checks

${buildFailuresSection(outcome.results)}

## How to read this

Each scenario implements an identical route shape in every framework, so the
difference is framework overhead, not application logic. The same Bombardier load
settings (connections, duration, warm-up) were applied to every contestant.

A tie means the runs cannot separate the contestants: with 95% confidence, the
difference could be zero. "±" is that 95% range.

> Plain Bun is \`Bun.serve\` with no framework. It shows the limit, so it is not ranked.
> Elysia 2 is a release candidate.
> Hyper sends six security headers, checks for method overrides and arms a
> handler timeout by default. The others do none of this by default. "Hyper
> (minimal)" is the same version with its \`MINIMAL_SECURITY\` preset, which turns
> those off.
`;
}

function timestamp(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/** Writes the battle report under reports/battle/<YYYY-MM-DD-HHmm>/. */
export async function writeBattleReport(
  meta: ReportMeta,
  outcome: BattleOutcome,
  versions: FrameworkVersions,
): Promise<string> {
  const dir = `reports/battle/${timestamp()}`;
  const content = renderBattleReport(meta, outcome, versions);
  await Bun.write(`${dir}/summary.md`, content);

  const json = JSON.stringify(
    { meta, versions, seed: outcome.seed, runs: outcome.runs, pin: outcome.pin, results: outcome.results },
    null,
    2,
  );
  await Bun.write(`${dir}/summary.json`, json);

  return dir;
}
