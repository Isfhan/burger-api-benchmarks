import type { ReportMeta } from '../src/types';
import type { FrameworkVersions } from './versions';
import { renderComparisonRows } from './comparison';
import {
  CONTESTANT_LABEL,
  CONTESTANT_ORDER,
  type BuildMode,
  type ContestantName,
} from './types';

/** One contestant's measurement for one scenario, produced by the worker. */
export interface OverheadResult {
  scenarioId: string;
  group: string;
  description: string;
  contestant: ContestantName;
  build: BuildMode;
  iterations: number;
  warmup: number;
  /** ops/s per round, in round order. */
  rounds: number[];
  meanOpsPerSec: number;
  minOpsPerSec: number;
  maxOpsPerSec: number;
  meanNsPerOp: number;
  failed: boolean;
  reason?: string;
}

export interface OverheadConfig {
  iterations: number;
  warmup: number;
  rounds: number;
}

function fmtInt(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function fmtOps(cell: OverheadResult, rounds: number): string {
  if (cell.failed) return 'FAIL';
  const base = `${fmtInt(cell.meanOpsPerSec)} ops/s`;
  if (rounds > 1 && cell.minOpsPerSec !== cell.maxOpsPerSec) {
    return `${base} (${fmtInt(cell.minOpsPerSec)}–${fmtInt(cell.maxOpsPerSec)})`;
  }
  return base;
}

function renderTable(header: string[], rows: string[][]): string {
  return [
    header.join(' | '),
    header.map(() => '---').join(' | '),
    ...rows.map((row) => row.join(' | ')),
  ].join('\n');
}

/** The per-scenario tables and the overall mean for one build mode. */
function renderTables(config: OverheadConfig, results: OverheadResult[]): string {
  const scenarioOrder: string[] = [];
  const byScenario = new Map<string, Map<ContestantName, OverheadResult>>();
  for (const result of results) {
    let cells = byScenario.get(result.scenarioId);
    if (!cells) {
      cells = new Map();
      byScenario.set(result.scenarioId, cells);
      scenarioOrder.push(result.scenarioId);
    }
    cells.set(result.contestant, result);
  }

  const scenarioTables = scenarioOrder
    .map((scenarioId) => {
      const cells = byScenario.get(scenarioId)!;
      const any = cells.values().next().value as OverheadResult | undefined;
      const rows = CONTESTANT_ORDER.filter((c) => cells.has(c)).map((c) => {
        const cell = cells.get(c)!;
        return [
          CONTESTANT_LABEL[c],
          fmtOps(cell, config.rounds),
          cell.failed ? '—' : cell.meanNsPerOp.toFixed(0),
        ];
      });
      return `### ${scenarioId} — ${any?.description ?? ''}\n\n${renderTable(
        ['Contestant', 'Throughput', 'ns/op (mean)'],
        rows,
      )}`;
    })
    .join('\n\n');

  const overall: string[][] = [];
  for (const contestant of CONTESTANT_ORDER) {
    const cells = scenarioOrder
      .map((id) => byScenario.get(id)!.get(contestant))
      .filter((cell): cell is OverheadResult => cell !== undefined && !cell.failed);
    if (cells.length === 0) continue;
    const meanOps =
      cells.reduce((sum, cell) => sum + cell.meanOpsPerSec, 0) / cells.length;
    const meanNs =
      cells.reduce((sum, cell) => sum + cell.meanNsPerOp, 0) / cells.length;
    overall.push([
      CONTESTANT_LABEL[contestant],
      `${fmtInt(meanOps)} ops/s`,
      meanNs.toFixed(0),
    ]);
  }

  return `## Per scenario

${scenarioTables}

## Overall mean (mean of the per-scenario means)

${renderTable(['Contestant', 'Throughput', 'ns/op'], overall)}`;
}

/** Each framework run normally and compiled: one table for all, one per scenario. */
export function renderOverheadComparison(results: OverheadResult[]): string {
  const ids = [...new Set(results.map((r) => r.scenarioId))];
  const value = (build: BuildMode, id: string, contestant: ContestantName) => {
    const result = results.find(
      (r) => r.build === build && r.scenarioId === id && r.contestant === contestant,
    );
    return result && !result.failed ? result.meanNsPerOp : undefined;
  };
  const table = (selected: string[]) => renderComparisonRows(selected, value, fmtInt);
  if (ids.length === 1) return `**${ids[0]}**\n\n${table(ids)}`;
  return [
    `**Average of ${ids.length} scenarios**\n\n${table(ids)}`,
    ...ids.map((id) => `**${id}**\n\n${table([id])}`),
  ].join('\n\n');
}

/** Renders the overhead report (per-scenario tables + overall mean) as Markdown. */
export function renderOverheadReport(
  meta: ReportMeta,
  config: OverheadConfig,
  results: OverheadResult[],
  versions: FrameworkVersions,
): string {
  const jitResults = results.filter((r) => r.build === 'jit');
  const aotResults = results.filter((r) => r.build === 'aot');
  const sections =
    aotResults.length === 0
      ? renderTables(config, jitResults)
      : `## Normal vs compiled (ns per request, lower is better)

${renderOverheadComparison(results)}

# Normal (\`bun file.ts\`)

${renderTables(config, jitResults)}

# Compiled (\`bun compile\`)

${renderTables(config, aotResults)}`;

  const failures = results.filter((r) => r.failed);
  const failureSection =
    failures.length === 0
      ? 'None. Every contestant passed the correctness gate.'
      : failures
          .map(
            (r) =>
              `- ${r.scenarioId} · ${CONTESTANT_LABEL[r.contestant]}${r.build === 'aot' ? ' (compiled)' : ''}: ${r.reason ?? 'failed'}`,
          )
          .join('\n');

  return `# BurgerAPI Overhead — In-Process Fetch Handler Comparison

_Generated ${meta.date} · Bun ${meta.bunVersion} · ${meta.os}/${meta.arch} · ${meta.cpu}_
**Frameworks:** BurgerAPI ${meta.burgerApiVersion} (${meta.burgerApiCommit}, ${meta.burgerApiDirty ? 'dirty' : 'clean'}) · Elysia ${versions.elysia} · Elysia 2 ${versions.elysia2} · Hono ${versions.hono} · Hono 5 ${versions.hono5} · Hyper ${versions.hyper}
**Method:** each contestant ran in its own process; ${config.warmup.toLocaleString('en-US')} warm-up iterations, then ${config.rounds} timed rounds of ${config.iterations.toLocaleString('en-US')} iterations. Every iteration awaits the handler and reads the response body (\`await res.text()\`). Cells show the mean of the rounds with the ops/s min–max spread in parentheses.
**Request reuse:** bodyless requests are prebuilt once outside the timed loop; POST requests are rebuilt per iteration for every contestant (a body can be read only once), so the same construction cost is paid by all.
**Correctness gate:** identical to the HTTP battle — each contestant's handler was probed once before warm-up; status, content-type and body had to match the expected response, and validation scenarios had to reject an invalid body with a 4xx. A \`FAIL\` cell was not measured.
**Skipped:** Express — not fetch-based, so it has no in-process \`Request → Response\` handler to measure.

${sections}

## Failed correctness checks

${failureSection}

## How to read this

This benchmark removes the network and the HTTP server: it calls each
framework's public in-process handler directly, so it measures framework
overhead alone. It is the right lens now that the HTTP battle is at parity
(Bun's single-thread HTTP ceiling dominates there).

> Footnote: BurgerAPI's Bun \`serve()\` path is not measured here. On Bun,
> \`serve()\` uses native per-method \`routes\` (static + \`:param\` + \`*\`) and
> never enters this fetch handler for matched paths. This benchmark measures the
> portable fetch path — \`burger.fetchHandler()\` / \`toFetchHandler()\` — the
> same code that runs on Cloudflare Workers, Deno, Vercel and node-server.
> Elysia, Hono and Hyper numbers are their public in-process handlers
> (\`app.handle\` / \`app.fetch\`). Hyper also uses native routes on Bun.
`;
}

function timestamp(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

/** Writes the overhead report under reports/battle/overhead-<YYYY-MM-DD-HHmm>/. */
export async function writeOverheadReport(
  meta: ReportMeta,
  config: OverheadConfig,
  results: OverheadResult[],
  versions: FrameworkVersions,
): Promise<string> {
  const dir = `reports/battle/overhead-${timestamp()}`;
  await Bun.write(
    `${dir}/summary.md`,
    renderOverheadReport(meta, config, results, versions),
  );
  await Bun.write(
    `${dir}/summary.json`,
    JSON.stringify({ meta, versions, config, results }, null, 2),
  );
  return dir;
}
