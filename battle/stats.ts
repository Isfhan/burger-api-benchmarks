import type { ContestantName } from './types';

/** The part of a battle result the comparison needs. */
export interface MeasuredRow {
  scenarioId: string;
  contestant: ContestantName;
  run: number;
  failed: boolean;
  metrics?: { requestsPerSec: number } | undefined;
}

/** Requests per second of one contestant, one value per run. */
export type RunValues = Map<ContestantName, number[]>;

export const mean = (values: number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

/** 95% t values for 1 to 30 degrees of freedom. */
const T95 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145,
  2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048,
  2.045, 2.042,
];

/**
 * How much faster (+) or slower (-) `a` is than `b` in percent, comparing the
 * same run of both. The real difference is within `margin` of `diff` with 95%
 * confidence. One run says nothing about noise, so its margin is infinite.
 */
export function compareRuns(a: number[], b: number[]): { diff: number; margin: number } {
  const diffs = a.map((value, run) => (value / b[run]! - 1) * 100);
  const diff = mean(diffs);
  const n = diffs.length;
  if (n < 2) return { diff, margin: Infinity };
  const variance = diffs.reduce((sum, d) => sum + (d - diff) ** 2, 0) / (n - 1);
  return { diff, margin: (T95[n - 2] ?? 1.96) * Math.sqrt(variance / n) };
}

/**
 * The contestants that are not clearly slower than the fastest one, fastest
 * first. More than one name means a tie. Plain Bun is the limit, not a
 * framework, so it never takes part.
 */
export function fastestGroup(values: RunValues): ContestantName[] {
  const ranked = [...values]
    .filter(([name]) => name !== 'bun')
    .sort((a, b) => mean(b[1]) - mean(a[1]));
  const best = ranked[0];
  if (!best) return [];
  return ranked
    .filter(([, runs]) => {
      if (runs === best[1]) return true;
      const { diff, margin } = compareRuns(runs, best[1]);
      return diff + margin >= 0;
    })
    .map(([name]) => name);
}

/** Per-run values of every contestant that passed all its runs of a scenario. */
export function scenarioRuns(rows: MeasuredRow[], scenarioId: string): RunValues {
  const byName = new Map<ContestantName, MeasuredRow[]>();
  for (const row of rows) {
    if (row.scenarioId !== scenarioId) continue;
    byName.set(row.contestant, [...(byName.get(row.contestant) ?? []), row]);
  }
  const values: RunValues = new Map();
  for (const [name, list] of byName) {
    if (list.some((row) => row.failed || !row.metrics)) continue;
    list.sort((a, b) => a.run - b.run);
    values.set(name, list.map((row) => row.metrics!.requestsPerSec));
  }
  return values;
}

/**
 * Per-run averages over the scenarios that every contestant passed, so all
 * averages cover the same work.
 */
export function overallRuns(rows: MeasuredRow[]): { values: RunValues; scenarios: string[] } {
  const names = [...new Set(rows.map((row) => row.contestant))];
  const all = [...new Set(rows.map((row) => row.scenarioId))].map((id) => ({
    id,
    values: scenarioRuns(rows, id),
  }));
  const complete = all.filter(({ values }) => names.every((name) => values.has(name)));
  const values: RunValues = new Map();
  if (complete.length) {
    for (const name of names) {
      const runs = complete[0]!.values.get(name)!.length;
      values.set(
        name,
        Array.from({ length: runs }, (_, run) =>
          mean(complete.map((scenario) => scenario.values.get(name)![run]!)),
        ),
      );
    }
  }
  return { values, scenarios: complete.map(({ id }) => id) };
}

/** How far apart the runs of one test were, in percent: the median and the worst. */
export function runSpread(rows: MeasuredRow[]): { median: number; max: number } {
  const spreads = [...new Set(rows.map((row) => row.scenarioId))]
    .flatMap((id) => [...scenarioRuns(rows, id).values()])
    .map((runs) => ((Math.max(...runs) - Math.min(...runs)) / mean(runs)) * 100)
    .sort((a, b) => a - b);
  return { median: spreads[Math.floor(spreads.length / 2)] ?? 0, max: spreads.at(-1) ?? 0 };
}
